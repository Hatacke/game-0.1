import { EnemyType } from '../types/game';

export interface EnemyShipRenderOptions {
  type: EnemyType | 'base_siege_boss';
  time: number;
  hitFlash?: boolean;
  slowed?: boolean;
  elite?: boolean;
  /** 0..1 proximity danger for sapper or charge level */
  danger?: number;
  /** 0..1 sniper charge/lock progress */
  sniperAimProgress?: number;
  /** Distance from sniper nose to target in local units */
  sniperLaserLen?: number;
  /** 0..1 shieldbearer impact flare */
  shieldFlash?: number;
  /** 0..1 phase jumper pre-blink glitch intensity */
  phaseGlitch?: number;
  /** 0..1 carrier / mortar / incubator bay open & launch charge */
  bayCharge?: number;
  /** 0..1 muzzle flash intensity right after firing */
  muzzleFlash?: number;
  /** 0..1 melee ram / close-range burst flash */
  meleeFlash?: number;
  /** Visual recoil shift backward along -Y (0..4 px) */
  recoilOffset?: number;
  /** Lateral banking roll angle in radians during lane maneuver */
  bankAngle?: number;
  /** 0..1 HP ratio for enraged states (e.g. berserker) */
  hpRatio?: number;
  /** True when charging / surging forward (rammer, astral_lancer, berserker) */
  afterburnerBoost?: boolean;
  /** True when shieldbearer/boss energy shield is active */
  shieldActive?: boolean;
  /** True when reflector prismatic mirror is raised */
  reflectActive?: boolean;
  /** True for undiscovered Archive silhouette cards */
  locked?: boolean;
  /** Optional sector primary tint */
  sectorPrimary?: string;
  /** True when rendering inside Archive / Briefing / Discovery thumbnail */
  isPreview?: boolean;
}

export interface EnemyProjectileRenderOptions {
  kind:
    | 'plasma'
    | 'sniper_bolt'
    | 'mortar_shell'
    | 'rocket'
    | 'ice_shard'
    | 'boss_orb'
    | 'boss_debuff'
    | 'cluster_shell'
    | 'poison_capsule';
  x: number;
  y: number;
  vx?: number;
  vy: number;
  color: string;
  radius?: number;
  time: number;
  hitFlash?: boolean;
  hp?: number;
  maxHp?: number;
  arcProgress?: number;
}

export interface EnemySpecialBeamOptions {
  kind:
    | 'medic_heal'
    | 'siphon_drain'
    | 'energy_link'
    | 'shield_tether'
    | 'jammer_wave'
    | 'sniper_fire_beam'
    | 'melee_cannon'
    | 'melee_ram_arc';
  x1: number;
  y1: number;
  x2?: number;
  y2?: number;
  radius?: number;
  color: string;
  progress: number; // 0..1
  time: number;
}

// ---------------------------------------------------------------------------
// Fast Zero-ShadowBlur Primitives (60 FPS on Mobile / Android)
// ---------------------------------------------------------------------------

function poly(ctx: CanvasRenderingContext2D, pts: ReadonlyArray<readonly [number, number]>) {
  if (pts.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
}

function mirrorPoly(
  ctx: CanvasRenderingContext2D,
  rightPts: ReadonlyArray<readonly [number, number]>
) {
  if (rightPts.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(rightPts[0][0], rightPts[0][1]);
  for (let i = 1; i < rightPts.length; i++) {
    ctx.lineTo(rightPts[i][0], rightPts[i][1]);
  }
  for (let i = rightPts.length - 1; i >= 0; i--) {
    if (rightPts[i][0] === 0 && (i === 0 || i === rightPts.length - 1)) continue;
    ctx.lineTo(-rightPts[i][0], rightPts[i][1]);
  }
  ctx.closePath();
}

/** Fast soft glow using 2 concentric translucent circles — strictly NO shadowBlur */
function softGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha = 0.28
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha * 0.45;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.56, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Layer 1: Reactive engine nozzle + animated flickering thrust plume + short wake */
function drawThruster(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  flameLen: number,
  outerColor: string,
  coreColor: string,
  time: number,
  phase = 0,
  locked = false
) {
  // Metallic thruster housing
  ctx.fillStyle = locked ? '#1E293B' : '#0F172A';
  ctx.strokeStyle = locked ? '#334155' : '#475569';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.62, y + 2.2);
  ctx.lineTo(x + w * 0.62, y + 2.2);
  ctx.lineTo(x + w * 0.46, y - 2.4);
  ctx.lineTo(x - w * 0.46, y - 2.4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (locked) return;

  const flicker = 0.84 + Math.sin(time * 28 + phase) * 0.16 + Math.cos(time * 43 + phase * 1.7) * 0.08;
  const len = flameLen * flicker;

  // Translucent exhaust wake trail behind flame
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = outerColor;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.44, y - 2);
  ctx.lineTo(x, y - 2 - len * 1.55);
  ctx.lineTo(x + w * 0.44, y - 2);
  ctx.closePath();
  ctx.fill();

  // Main outer thrust cone
  ctx.globalAlpha = 0.72;
  ctx.fillStyle = outerColor;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.42, y - 1.8);
  ctx.lineTo(x, y - 1.8 - len);
  ctx.lineTo(x + w * 0.42, y - 1.8);
  ctx.closePath();
  ctx.fill();

  // Bright hot inner thrust core
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = coreColor;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.22, y - 1.6);
  ctx.lineTo(x, y - 1.6 - len * 0.62);
  ctx.lineTo(x + w * 0.22, y - 1.6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Layer 5: Crisp weapon muzzle flash starburst/cone strictly at barrel tip (+Y direction) */
function drawMuzzleFlash(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  intensity: number,
  color: string,
  size = 6.5
) {
  if (intensity <= 0.04) return;
  const s = size * (0.65 + intensity * 0.65);
  ctx.save();
  ctx.translate(x, y);

  // Soft outer cone glow
  ctx.globalAlpha = Math.min(1, intensity * 0.55);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, s * 1.8);
  ctx.lineTo(s * 0.75, s * 0.25);
  ctx.lineTo(0, -s * 0.3);
  ctx.lineTo(-s * 0.75, s * 0.25);
  ctx.closePath();
  ctx.fill();

  // Cross-star flash
  ctx.globalAlpha = Math.min(1, intensity * 0.95);
  ctx.fillStyle = '#FFFBEB';
  ctx.beginPath();
  ctx.moveTo(0, s * 1.25);
  ctx.lineTo(s * 0.22, s * 0.22);
  ctx.lineTo(s * 0.85, 0);
  ctx.lineTo(s * 0.22, -s * 0.16);
  ctx.lineTo(0, -s * 0.35);
  ctx.lineTo(-s * 0.22, -s * 0.16);
  ctx.lineTo(-s * 0.85, 0);
  ctx.lineTo(-s * 0.22, s * 0.22);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Layer 5: Visible twin or single cannon barrel pointing forward (+Y) */
function drawBarrel(
  ctx: CanvasRenderingContext2D,
  x: number,
  yStart: number,
  length: number,
  width: number,
  accent: string,
  locked = false,
  hitFlash = false
) {
  ctx.fillStyle = locked ? '#1E293B' : hitFlash ? '#F8FAFC' : '#334155';
  ctx.strokeStyle = '#070B14';
  ctx.lineWidth = 0.85;
  ctx.fillRect(x - width / 2, yStart, width, length);
  ctx.strokeRect(x - width / 2, yStart, width, length);

  // Specular metallic highlight strip on barrel
  if (!locked) {
    ctx.fillStyle = 'rgba(226, 232, 240, 0.32)';
    ctx.fillRect(x - width * 0.28, yStart + 0.5, width * 0.28, Math.max(1, length - 1.5));
    // Glowing muzzle collar
    ctx.fillStyle = hitFlash ? '#FFFFFF' : accent;
    ctx.fillRect(x - width * 0.45, yStart + length - 1.8, width * 0.9, 1.8);
  }
}

/** Layer 4: Armored cockpit canopy / AI optical visor with specular glass glint */
function drawCanopy(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  glowColor: string,
  locked = false,
  hitFlash = false
) {
  // Armored frame
  ctx.fillStyle = locked ? '#1E293B' : '#090D16';
  ctx.beginPath();
  ctx.ellipse(x, y, rx + 1.1, ry + 1.1, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tinted canopy glass / visor
  ctx.fillStyle = locked ? '#334155' : hitFlash ? '#FFFFFF' : glowColor;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  if (!locked && !hitFlash) {
    // Upper specular glint
    ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
    ctx.beginPath();
    ctx.ellipse(x - rx * 0.26, y - ry * 0.22, rx * 0.34, ry * 0.26, -0.35, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Layer 3: Subtle armor seam + top-edge metallic bevel glint */
function drawPanelBevel(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  locked = false
) {
  if (locked) return;
  ctx.strokeStyle = 'rgba(7, 11, 20, 0.72)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(226, 232, 240, 0.24)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(x1, y1 + 0.7);
  ctx.lineTo(x2, y2 + 0.7);
  ctx.stroke();
}

/** Elite golden-amber wingtip command trim + extra dorsal stabilizers */
function drawEliteCommandTrim(
  ctx: CanvasRenderingContext2D,
  halfSpan: number,
  noseY: number,
  tailY: number,
  time: number
) {
  const pulse = 0.76 + Math.sin(time * 7) * 0.2;
  ctx.save();
  // Extra dorsal command stabilizer winglets
  ctx.fillStyle = '#451A03';
  ctx.strokeStyle = '#FBBF24';
  ctx.lineWidth = 1.25;
  for (const s of [-1, 1] as const) {
    poly(ctx, [
      [s * (halfSpan * 0.78), tailY + 3],
      [s * (halfSpan + 4.5), tailY - 2.5],
      [s * (halfSpan + 2.8), tailY + 6.5],
      [s * (halfSpan * 0.7), tailY + 7.5],
    ]);
    ctx.fill();
    ctx.stroke();

    // Command gold chevron along outer wing edge
    ctx.strokeStyle = '#FDE047';
    ctx.globalAlpha = pulse;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(s * (halfSpan * 0.55), noseY * 0.35);
    ctx.lineTo(s * (halfSpan + 1.5), tailY * 0.32);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#FBBF24';
  }

  // Golden command rank chevron near nose
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-4, tailY + 6);
  ctx.lineTo(0, tailY + 9.5);
  ctx.lineTo(4, tailY + 6);
  ctx.stroke();
  ctx.restore();
}

interface ShipPalette {
  hullDark: string;
  hullMid: string;
  hullLight: string;
  accent: string;
  glow: string;
  flameOuter: string;
  flameCore: string;
  outline: string;
}

function resolvePalette(
  base: Omit<ShipPalette, 'outline'>,
  opts: EnemyShipRenderOptions
): ShipPalette {
  if (opts.locked) {
    return {
      hullDark: '#1E293B',
      hullMid: '#283548',
      hullLight: '#334155',
      accent: '#475569',
      glow: '#475569',
      flameOuter: '#334155',
      flameCore: '#475569',
      outline: '#0F172A',
    };
  }
  if (opts.hitFlash) {
    return {
      hullDark: '#E2E8F0',
      hullMid: '#FFFFFF',
      hullLight: '#FFFFFF',
      accent: '#FFFFFF',
      glow: '#FFFFFF',
      flameOuter: base.flameOuter,
      flameCore: '#FFFFFF',
      outline: '#FFFFFF',
    };
  }
  const outline = opts.slowed ? '#67E8F9' : '#070B14';
  if (opts.slowed) {
    return {
      ...base,
      hullMid: '#2A4359',
      hullLight: '#3B607A',
      outline,
    };
  }
  return { ...base, outline };
}

// ---------------------------------------------------------------------------
// A. BASE FLEET (8 Core Enemy Ships)
// ---------------------------------------------------------------------------

/** 1. Разведчик (scout) — sharp reverse-swept light starfighter, 2 thrusters, twin nose autocannons */
function drawScoutShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false, muzzleFlash = 0 } = opts;
  const p = resolvePalette(
    {
      hullDark: '#1E2330',
      hullMid: '#31384B',
      hullLight: '#49546E',
      accent: '#F43F5E',
      glow: '#FB7185',
      flameOuter: '#F97316',
      flameCore: '#FEF08A',
    },
    opts
  );

  // Layer 1: Twin rear thrusters
  const flameLen = elite ? 12.5 : 8.5;
  drawThruster(ctx, -4.6, -11.5, 4.2, flameLen, p.flameOuter, p.flameCore, time, 0, locked);
  drawThruster(ctx, 4.6, -11.5, 4.2, flameLen, p.flameOuter, p.flameCore, time, 1.9, locked);

  // Layer 5 (under-mount): Pair of short nose autocannons
  drawBarrel(ctx, -4.4, 7.5, 6.2, 2.0, p.accent, locked, hitFlash);
  drawBarrel(ctx, 4.4, 7.5, 6.2, 2.0, p.accent, locked, hitFlash);

  // Layer 2: Reverse-swept interceptor wings + fuselage silhouette
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.4;
  mirrorPoly(ctx, [
    [0, 15.5],
    [3.8, 9.5],
    [5.8, 3.5],
    [13.8, 6.8], // forward-swept wingtip
    [15.2, 1.5],
    [9.4, -7.8],
    [6.6, -11.6],
    [2.6, -9.8],
    [0, -11.2],
  ]);
  ctx.fill();
  ctx.stroke();

  // Layer 3: Mid armor deck, panel seams & crimson wing markings
  ctx.fillStyle = p.hullMid;
  mirrorPoly(ctx, [
    [0, 13.8],
    [3.1, 7.8],
    [6.2, 0.5],
    [5.4, -9.6],
    [0, -8.2],
  ]);
  ctx.fill();

  if (!locked) {
    // Wing crimson identification stripes
    ctx.fillStyle = p.accent;
    for (const s of [-1, 1] as const) {
      poly(ctx, [
        [s * 7.2, 1.2],
        [s * 12.8, 3.8],
        [s * 12.0, 0.6],
        [s * 6.8, -2.0],
      ]);
      ctx.fill();
    }
    drawPanelBevel(ctx, -5.2, -1.5, 5.2, -1.5, locked);
    drawPanelBevel(ctx, -3.5, 4.5, 3.5, 4.5, locked);
  }

  // Layer 4: Narrow sleek cockpit canopy
  drawCanopy(ctx, 0, 2.2, 2.3, 4.8, p.glow, locked, hitFlash);

  if (elite && !locked) drawEliteCommandTrim(ctx, 14.5, 14, -10, time);
  if (muzzleFlash > 0 && !locked) {
    drawMuzzleFlash(ctx, -4.4, 14.2, muzzleFlash, p.glow, 5.5);
    drawMuzzleFlash(ctx, 4.4, 14.2, muzzleFlash, p.glow, 5.5);
  }
}

/** 2. Щитоносец (shieldbearer) — heavy bastion corvette, 2 forward shield pylons, curved segmented barrier, central pulse turret */
function drawShieldbearerShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const {
    time,
    elite = false,
    locked = false,
    hitFlash = false,
    shieldFlash = 0,
    shieldActive = true,
    muzzleFlash = 0,
  } = opts;
  const p = resolvePalette(
    {
      hullDark: '#1B2434',
      hullMid: '#2D3A50',
      hullLight: '#475A77',
      accent: '#FB923C',
      glow: '#38BDF8',
      flameOuter: '#F97316',
      flameCore: '#FEF08A',
    },
    opts
  );

  // Layer 1: Twin heavy outboard engines
  const flameLen = elite ? 12 : 8.5;
  drawThruster(ctx, -8.5, -13, 5.2, flameLen, p.flameOuter, p.flameCore, time, 0.4, locked);
  drawThruster(ctx, 8.5, -13, 5.2, flameLen, p.flameOuter, p.flameCore, time, 2.3, locked);

  // Layer 2: Wide armored assault hull with forward shield-projector arms
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.5;
  mirrorPoly(ctx, [
    [0, 9.5],
    [6.5, 9.5],
    [10.2, 13.8], // forward pylon outer tip
    [14.2, 11.2],
    [16.8, 3.2],
    [15.4, -8.8],
    [11.0, -13.2],
    [5.2, -12.0],
    [0, -13.0],
  ]);
  ctx.fill();
  ctx.stroke();

  // Layer 3: Upper armored bulkhead & pylon emitters
  ctx.fillStyle = p.hullMid;
  mirrorPoly(ctx, [
    [0, 8.0],
    [6.8, 7.2],
    [12.4, 2.2],
    [11.2, -9.8],
    [0, -10.5],
  ]);
  ctx.fill();

  if (!locked) {
    // Orange flank armor plates + cyan pylon projector nodes
    ctx.fillStyle = p.accent;
    ctx.fillRect(-13.8, -5.5, 3.2, 10.5);
    ctx.fillRect(10.6, -5.5, 3.2, 10.5);
    drawPanelBevel(ctx, -10, -2, 10, -2, locked);
    drawPanelBevel(ctx, -7, 4.5, 7, 4.5, locked);

    // Pylon emitter tips
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(-13.4, 10.2, 3.8, 3.2);
    ctx.fillRect(9.6, 10.2, 3.8, 3.2);
  }

  // Layer 4 & 5: Central recessed pulse turret + optical sensor
  ctx.fillStyle = locked ? '#1E293B' : '#0F172A';
  ctx.strokeStyle = p.hullLight;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(0, 1.5, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  drawBarrel(ctx, -2.0, 5.2, 6.2, 1.9, p.accent, locked, hitFlash);
  drawBarrel(ctx, 2.0, 5.2, 6.2, 1.9, p.accent, locked, hitFlash);
  drawCanopy(ctx, 0, 0.5, 2.4, 2.4, '#FB7185', locked, hitFlash);

  // Layer 5b: Curved segmented energy shield stretched between the two pylons
  if (!locked && shieldActive) {
    const flashBoost = shieldFlash > 0 ? 1 : 0;
    const pulse = 0.72 + Math.sin(time * 6) * 0.16;
    ctx.save();
    // Translucent shield energy wash
    ctx.strokeStyle = flashBoost ? '#FFFFFF' : '#38BDF8';
    ctx.globalAlpha = flashBoost ? 0.55 : 0.25 * pulse;
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.arc(0, 4.5, 16.4, Math.PI * 0.16, Math.PI * 0.84);
    ctx.stroke();

    // Segmented crisp shield arcs (3 segments)
    ctx.globalAlpha = flashBoost ? 1 : 0.92 * pulse;
    ctx.strokeStyle = flashBoost ? '#E0F2FE' : '#7DD3FC';
    ctx.lineWidth = 2.2;
    const segs: [number, number][] = [
      [Math.PI * 0.16, Math.PI * 0.35],
      [Math.PI * 0.39, Math.PI * 0.61],
      [Math.PI * 0.65, Math.PI * 0.84],
    ];
    for (const [a1, a2] of segs) {
      ctx.beginPath();
      ctx.arc(0, 4.5, 16.4, a1, a2);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (elite && !locked) drawEliteCommandTrim(ctx, 16.8, 12, -12, time);
  if (muzzleFlash > 0 && !locked) {
    drawMuzzleFlash(ctx, -2.0, 11.8, muzzleFlash, '#FB923C', 5.2);
    drawMuzzleFlash(ctx, 2.0, 11.8, muzzleFlash, '#FB923C', 5.2);
  }
}

/** 3. Сапёр (sapper) — fireship / guided torpedo with 4 splayed spike stabilizers, exposed pulsing nose warhead & overload sparks */
function drawSapperShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false, danger = 0 } = opts;
  const p = resolvePalette(
    {
      hullDark: '#26171E',
      hullMid: '#3E222B',
      hullLight: '#6B2F3B',
      accent: '#F97316',
      glow: '#F43F5E',
      flameOuter: '#EF4444',
      flameCore: '#FEF08A',
    },
    opts
  );

  // Layer 1: High-output torpedo main booster
  const flameLen = (elite ? 15 : 11) + danger * 7;
  drawThruster(ctx, 0, -13.5, 7.0, flameLen, p.flameOuter, p.flameCore, time, 0.7, locked);

  // Layer 2: 4 splayed stabilizer spike fins + compact torpedo hull
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.4;
  for (const s of [-1, 1] as const) {
    // Rear wide fin
    poly(ctx, [
      [s * 4.5, -5.5],
      [s * 14.5, -12.5],
      [s * 12.2, -4.5],
      [s * 6.5, -1.0],
    ]);
    ctx.fill();
    ctx.stroke();

    // Forward clamp spike cradling warhead
    poly(ctx, [
      [s * 5.8, 1.5],
      [s * 13.4, 9.8],
      [s * 8.6, 11.4],
      [s * 5.2, 5.2],
    ]);
    ctx.fill();
    ctx.stroke();
  }

  // Main cylindrical-beveled torpedo body
  ctx.fillStyle = p.hullMid;
  mirrorPoly(ctx, [
    [0, 6.5],
    [6.6, 4.5],
    [7.4, -4.5],
    [5.2, -13.0],
    [0, -13.6],
  ]);
  ctx.fill();
  ctx.stroke();

  // Layer 3: Hazard striping & cooling ribs
  if (!locked) {
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(-5.2, -7.8, 10.4, 2.0);
    ctx.fillStyle = '#070B14';
    ctx.fillRect(-3.4, -7.8, 2.0, 2.0);
    ctx.fillRect(1.4, -7.8, 2.0, 2.0);
    drawPanelBevel(ctx, -5.8, -1.8, 5.8, -1.8, locked);
  }

  // Layer 4 & 5: Exposed pulsing crimson-orange warhead in the nose
  const pulseRate = 8 + danger * 18;
  const pulse = 0.72 + Math.sin(time * pulseRate) * 0.28;
  if (!locked) {
    softGlow(ctx, 0, 8.8, 9.5 + danger * 4, '#F97316', 0.34 + danger * 0.28);
  }
  ctx.fillStyle = locked ? '#475569' : hitFlash ? '#FFFFFF' : '#EA580C';
  ctx.strokeStyle = locked ? '#334155' : '#FED7AA';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 8.4, 5.2 + pulse * 0.65, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!locked && !hitFlash) {
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(0, 8.4, 2.5 + pulse * 0.5, 0, Math.PI * 2);
    ctx.fill();

    // Crackling overload sparks arcing between front claws & warhead
    ctx.strokeStyle = '#FEF08A';
    ctx.globalAlpha = 0.55 + pulse * 0.4;
    ctx.lineWidth = 1.1;
    const j1 = Math.sin(time * 31) * 2.2;
    const j2 = Math.cos(time * 37) * 2.2;
    ctx.beginPath();
    ctx.moveTo(-9.5, 9.6);
    ctx.lineTo(-4.8, 8.4 + j1);
    ctx.lineTo(0, 8.4);
    ctx.lineTo(4.8, 8.4 + j2);
    ctx.lineTo(9.5, 9.6);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  if (elite && !locked) drawEliteCommandTrim(ctx, 14, 10, -12, time);
}

/** 4. Снайпер-излучатель (sniper) — long narrow rail frigate, twin full-length parallel rail barrels, cooling radiators & red laser lens */
function drawSniperShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const {
    time,
    elite = false,
    locked = false,
    hitFlash = false,
    sniperAimProgress = 0,
    sniperLaserLen = 0,
    muzzleFlash = 0,
    isPreview = false,
  } = opts;
  const p = resolvePalette(
    {
      hullDark: '#191C2B',
      hullMid: '#2D3148',
      hullLight: '#4A5173',
      accent: '#F43F5E',
      glow: '#FB7185',
      flameOuter: '#EC4899',
      flameCore: '#FDF2F8',
    },
    opts
  );

  // Layer 1: Twin narrow ion thrusters
  const flameLen = elite ? 12.5 : 8.5;
  drawThruster(ctx, -3.8, -16.5, 3.4, flameLen, p.flameOuter, p.flameCore, time, 0.3, locked);
  drawThruster(ctx, 3.8, -16.5, 3.4, flameLen, p.flameOuter, p.flameCore, time, 2.1, locked);

  // Layer 2: Long slender frigate fuselage with side cooling radiator fins
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.35;
  mirrorPoly(ctx, [
    [0, 6.0],
    [5.8, 5.2],
    [12.2, -2.5], // side cooling radiator wing
    [11.4, -10.5],
    [6.4, -16.2],
    [0, -15.0],
  ]);
  ctx.fill();
  ctx.stroke();

  // Layer 3: Radiator fin slots & central reactor spine
  ctx.fillStyle = p.hullMid;
  ctx.fillRect(-5.0, -14.0, 10.0, 18.5);
  if (!locked) {
    ctx.fillStyle = '#FB7185';
    for (let ry = -9.5; ry <= -3.5; ry += 3.0) {
      ctx.fillRect(-10.8, ry, 4.4, 1.3);
      ctx.fillRect(6.4, ry, 4.4, 1.3);
    }
    drawPanelBevel(ctx, -4.5, -5.0, 4.5, -5.0, locked);
  }

  // Layer 5: Twin long parallel railgun barrels running along entire forward hull
  for (const s of [-1, 1] as const) {
    ctx.fillStyle = locked ? '#1E293B' : hitFlash ? '#FFFFFF' : '#334155';
    ctx.strokeStyle = p.outline;
    ctx.lineWidth = 1.1;
    poly(ctx, [
      [s * 2.2, -3.0],
      [s * 5.6, -3.0],
      [s * 4.8, 18.8],
      [s * 2.5, 18.8],
    ]);
    ctx.fill();
    ctx.stroke();

    if (!locked) {
      // Inner crimson rail induction coils
      ctx.fillStyle = p.accent;
      ctx.fillRect(s > 0 ? 2.4 : -3.5, 3.0, 1.1, 13.5);
    }
  }

  // Layer 4: Optical sniper sensor + incandescent crimson laser lens between rails
  drawCanopy(ctx, 0, -8.0, 2.2, 3.5, '#F43F5E', locked, hitFlash);

  const charge = Math.max(0, Math.min(1, sniperAimProgress));
  if (!locked) {
    const lensR = 2.6 + charge * 2.6;
    softGlow(ctx, 0, 11.5, lensR * 2.6, '#F43F5E', 0.28 + charge * 0.45);
    ctx.fillStyle = charge > 0.72 ? '#FFF1F2' : '#FB7185';
    ctx.beginPath();
    ctx.arc(0, 11.5, lensR, 0, Math.PI * 2);
    ctx.fill();

    // Charging targeting laser sight stretching from lens to target
    if (charge > 0.06 && !isPreview && sniperLaserLen > 12) {
      const len = sniperLaserLen - 11;
      ctx.save();
      // Wide faint warning corridor narrows as charge nears 1.0
      const beamW = Math.max(0.8, 3.8 * (1 - charge * 0.72));
      ctx.strokeStyle = '#F43F5E';
      ctx.globalAlpha = 0.22 + charge * 0.55;
      ctx.lineWidth = beamW + 1.8;
      ctx.beginPath();
      ctx.moveTo(0, 12.5);
      ctx.lineTo(0, 12.5 + len);
      ctx.stroke();

      // Crisp inner targeting laser
      ctx.strokeStyle = charge > 0.8 ? '#FFFFFF' : '#FDA4AF';
      ctx.globalAlpha = 0.5 + charge * 0.5;
      ctx.lineWidth = Math.max(0.9, 1.0 + charge * 1.4);
      if (charge < 0.75) ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(0, 12.5);
      ctx.lineTo(0, 12.5 + len);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  if (elite && !locked) drawEliteCommandTrim(ctx, 12.5, 16, -14, time);
  if (muzzleFlash > 0 && !locked) {
    drawMuzzleFlash(ctx, 0, 19.0, muzzleFlash, '#F43F5E', 9.0);
  }
}

/** 5. Фазовый прыгун (phase_jumper) — angular dark-violet stealth craft with floating wing consoles & warp core */
function drawPhaseJumperShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false, phaseGlitch = 0, muzzleFlash = 0 } = opts;
  const p = resolvePalette(
    {
      hullDark: '#1C1430',
      hullMid: '#312154',
      hullLight: '#5B3E94',
      accent: '#C084FC',
      glow: '#E879F9',
      flameOuter: '#A855F7',
      flameCore: '#F5D0FE',
    },
    opts
  );

  const floatSpread = 1.6 + Math.sin(time * 5.2) * 1.1 + phaseGlitch * 3.5;

  // Layer 1: Central warp engine plume
  drawThruster(ctx, 0, -11.5, 5.0, elite ? 13 : 9.5, p.flameOuter, p.flameCore, time, 1.1, locked);

  // Layer 2: Separated floating wing consoles hovering around the warp core
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.3;
  for (const s of [-1, 1] as const) {
    const ox = s * floatSpread;
    poly(ctx, [
      [s * 6.5 + ox, 9.5],
      [s * 14.5 + ox, 2.0],
      [s * 12.0 + ox, -9.8],
      [s * 6.8 + ox, -5.2],
    ]);
    ctx.fill();
    ctx.stroke();

    // Layer 5: Slim plasma emitter needles mounted in floating wings
    drawBarrel(ctx, s * 8.6 + ox, 7.2, 5.5, 1.6, p.glow, locked, hitFlash);

    if (!locked) {
      // Energy tether connecting floating wing console to core
      ctx.strokeStyle = '#C084FC';
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(s * 4.2, -1.0);
      ctx.lineTo(s * 7.2 + ox, -1.0);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  // Central stealth dagger fuselage
  ctx.fillStyle = p.hullMid;
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.35;
  mirrorPoly(ctx, [
    [0, 14.5],
    [4.4, 5.5],
    [5.2, -7.5],
    [2.8, -12.0],
    [0, -10.5],
  ]);
  ctx.fill();
  ctx.stroke();

  // Layer 4: Glowing warp-drive core + angular visor
  if (!locked) {
    softGlow(ctx, 0, -1.8, 7.5, '#C084FC', 0.35 + phaseGlitch * 0.35);
    ctx.fillStyle = '#F5D0FE';
    ctx.beginPath();
    ctx.arc(0, -1.8, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
  drawCanopy(ctx, 0, 5.5, 1.9, 3.6, '#E879F9', locked, hitFlash);

  if (elite && !locked) drawEliteCommandTrim(ctx, 15.5, 13, -10, time);
  if (muzzleFlash > 0 && !locked) {
    drawMuzzleFlash(ctx, -(8.6 + floatSpread), 13.2, muzzleFlash, '#E879F9', 5.0);
    drawMuzzleFlash(ctx, 8.6 + floatSpread, 13.2, muzzleFlash, '#E879F9', 5.0);
  }
}

/** 6. Дрон-ремонтник (medic) — rounded high-tech orbital cutter, twin manipulator claws, emerald cross core & repair emitter */
function drawMedicShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false, bayCharge = 0 } = opts;
  const p = resolvePalette(
    {
      hullDark: '#162825',
      hullMid: '#26443F',
      hullLight: '#3B6E65',
      accent: '#34D399',
      glow: '#6EE7B7',
      flameOuter: '#10B981',
      flameCore: '#D1FAE5',
    },
    opts
  );

  // Layer 1: Twin clean green-white ion thrusters
  drawThruster(ctx, -5.5, -11.8, 4.0, elite ? 11 : 7.5, p.flameOuter, p.flameCore, time, 0.5, locked);
  drawThruster(ctx, 5.5, -11.8, 4.0, elite ? 11 : 7.5, p.flameOuter, p.flameCore, time, 2.5, locked);

  // Layer 5: Two articulated forward repair manipulator claws
  const clawWave = Math.sin(time * 4.5) * 1.1;
  ctx.strokeStyle = locked ? '#334155' : '#94A3B8';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  for (const s of [-1, 1] as const) {
    ctx.beginPath();
    ctx.moveTo(s * 6.2, 6.2);
    ctx.lineTo(s * (9.5 + clawWave * 0.5), 11.8);
    ctx.lineTo(s * (5.8 - clawWave * 0.4), 15.4);
    ctx.stroke();

    if (!locked) {
      ctx.fillStyle = p.glow;
      ctx.beginPath();
      ctx.arc(s * (5.8 - clawWave * 0.4), 15.4, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Layer 2: Rounded technological orbital cutter hull
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, -0.8, 12.2, 11.0, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Layer 3: Upper ceramic-steel dorsal shell + seam lines
  ctx.fillStyle = p.hullMid;
  ctx.beginPath();
  ctx.ellipse(0, -1.2, 9.2, 8.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Forward repair beam emitter lens
  ctx.fillStyle = locked ? '#334155' : '#065F46';
  ctx.fillRect(-3.4, 7.6, 6.8, 4.2);
  if (!locked) {
    softGlow(ctx, 0, 11.8, 6.2 + bayCharge * 4, '#34D399', 0.35 + bayCharge * 0.35);
    ctx.fillStyle = '#A7F3D0';
    ctx.beginPath();
    ctx.arc(0, 11.4, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Layer 4: Glowing emerald cross energy core
  if (!locked) {
    softGlow(ctx, 0, -1.2, 8.2, '#34D399', 0.3);
    ctx.fillStyle = hitFlash ? '#FFFFFF' : '#34D399';
    ctx.fillRect(-1.8, -5.8, 3.6, 9.2);
    ctx.fillRect(-4.6, -3.0, 9.2, 3.6);
    ctx.fillStyle = '#ECFDF5';
    ctx.fillRect(-0.9, -4.4, 1.8, 6.4);
    ctx.fillRect(-3.2, -2.1, 6.4, 1.8);
  }

  if (elite && !locked) drawEliteCommandTrim(ctx, 13.0, 10, -11, time);
}

/** 7. Носитель (carrier) — twin-hull catamaran light carrier with open central flight deck, runway lights, docked mini-drones & 2 side turrets */
function drawCarrierShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false, bayCharge = 0, muzzleFlash = 0 } = opts;
  const p = resolvePalette(
    {
      hullDark: '#1A1F33',
      hullMid: '#2D3554',
      hullLight: '#4A5785',
      accent: '#818CF8',
      glow: '#A5B4FC',
      flameOuter: '#6366F1',
      flameCore: '#E0E7FF',
    },
    opts
  );

  // Layer 1: Quad engines (2 per catamaran hull)
  const flameLen = elite ? 13.5 : 9.5;
  drawThruster(ctx, -13.5, -15.5, 4.4, flameLen, p.flameOuter, p.flameCore, time, 0.2, locked);
  drawThruster(ctx, -8.0, -15.5, 4.0, flameLen * 0.9, p.flameOuter, p.flameCore, time, 1.1, locked);
  drawThruster(ctx, 8.0, -15.5, 4.0, flameLen * 0.9, p.flameOuter, p.flameCore, time, 2.0, locked);
  drawThruster(ctx, 13.5, -15.5, 4.4, flameLen, p.flameOuter, p.flameCore, time, 3.1, locked);

  // Layer 2: Central recessed open flight deck bridge
  ctx.fillStyle = locked ? '#0F172A' : '#0B0F1D';
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.4;
  ctx.fillRect(-8.5, -13.5, 17.0, 27.5);
  ctx.strokeRect(-8.5, -13.5, 17.0, 27.5);

  // Open flight deck launch glow + runway guide lights + docked mini-drones
  if (!locked) {
    if (bayCharge > 0.05) {
      ctx.fillStyle = '#818CF8';
      ctx.globalAlpha = 0.2 + bayCharge * 0.45;
      ctx.fillRect(-6.8, -11.5, 13.6, 25.0);
      ctx.globalAlpha = 1;
    }
    // Center runway dashed strip
    ctx.strokeStyle = bayCharge > 0.2 ? '#FDE047' : '#818CF8';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 3]);
    ctx.lineDashOffset = -time * 18;
    ctx.beginPath();
    ctx.moveTo(0, -11.5);
    ctx.lineTo(0, 13.0);
    ctx.stroke();
    ctx.setLineDash([]);

    // Blinking runway edge lights
    for (let ly = -9; ly <= 10; ly += 6) {
      const on = ((Math.floor(time * 6) + Math.floor((ly + 10) / 6)) % 3) === 0;
      ctx.fillStyle = on ? '#FDE047' : '#6366F1';
      ctx.fillRect(-6.4, ly, 1.5, 1.5);
      ctx.fillRect(4.9, ly, 1.5, 1.5);
    }

    // 2 visible mini-drones parked on launch catapult
    for (const dy of [-5.5, 4.5]) {
      ctx.fillStyle = '#E0E7FF';
      poly(ctx, [
        [0, dy + 3.4],
        [3.2, dy - 1.6],
        [0, dy - 0.5],
        [-3.2, dy - 1.6],
      ]);
      ctx.fill();
    }
  }

  // Twin armored catamaran side hulls
  for (const s of [-1, 1] as const) {
    ctx.fillStyle = p.hullDark;
    ctx.strokeStyle = p.outline;
    ctx.lineWidth = 1.45;
    poly(ctx, [
      [s * 7.2, 16.2],
      [s * 14.2, 13.0],
      [s * 18.6, 4.5],
      [s * 18.2, -11.5],
      [s * 14.5, -15.8],
      [s * 7.2, -15.2],
    ]);
    ctx.fill();
    ctx.stroke();

    // Layer 3: Upper deck plating & accent stripe
    ctx.fillStyle = p.hullMid;
    poly(ctx, [
      [s * 8.4, 13.4],
      [s * 13.2, 10.6],
      [s * 15.8, 3.2],
      [s * 15.2, -10.5],
      [s * 8.4, -12.6],
    ]);
    ctx.fill();

    if (!locked) {
      ctx.fillStyle = p.accent;
      ctx.fillRect(s > 0 ? 11.2 : -13.6, -8.5, 2.4, 15.5);
    }

    // Layer 5: Side defensive point-defense gun turrets
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(s * 14.5, 1.5, 3.0, 0, Math.PI * 2);
    ctx.fill();
    drawBarrel(ctx, s * 14.5, 3.2, 5.2, 1.6, p.glow, locked, hitFlash);
  }

  // Layer 4: Armored command bridge on starboard hull
  drawCanopy(ctx, 11.5, -5.5, 2.0, 3.4, '#FB7185', locked, hitFlash);
  drawCanopy(ctx, -11.5, -5.5, 2.0, 3.4, '#FB7185', locked, hitFlash);

  if (elite && !locked) drawEliteCommandTrim(ctx, 18.8, 15, -14, time);
  if (muzzleFlash > 0 && !locked) {
    drawMuzzleFlash(ctx, -14.5, 8.8, muzzleFlash, p.glow, 4.8);
    drawMuzzleFlash(ctx, 14.5, 8.8, muzzleFlash, p.glow, 4.8);
  }
}

/** 8. Джаггернаут (juggernaut) — multi-tiered heavy assault dreadnought, wedged prow ram, 2 twin side plasma cannons, 3 powerful orange engines */
function drawJuggernautShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false, muzzleFlash = 0, meleeFlash = 0 } = opts;
  const p = resolvePalette(
    {
      hullDark: '#23191B',
      hullMid: '#3A282B',
      hullLight: '#5C3F44',
      accent: '#FB923C',
      glow: '#F97316',
      flameOuter: '#F97316',
      flameCore: '#FEF08A',
    },
    opts
  );

  // Layer 1: 3 powerful orange main march thrusters
  const flameLen = elite ? 15.5 : 11.5;
  drawThruster(ctx, -10.2, -16.8, 5.8, flameLen * 0.9, p.flameOuter, p.flameCore, time, 0.2, locked);
  drawThruster(ctx, 0, -17.6, 7.6, flameLen * 1.15, p.flameOuter, p.flameCore, time, 1.4, locked);
  drawThruster(ctx, 10.2, -16.8, 5.8, flameLen * 0.9, p.flameOuter, p.flameCore, time, 2.6, locked);

  // Layer 5 (side pods): Twin heavy paired plasma cannons on both sponsons
  for (const s of [-1, 1] as const) {
    ctx.fillStyle = p.hullDark;
    ctx.strokeStyle = p.outline;
    ctx.lineWidth = 1.3;
    ctx.fillRect(s > 0 ? 12.5 : -20.5, -5.5, 8.0, 14.0);
    ctx.strokeRect(s > 0 ? 12.5 : -20.5, -5.5, 8.0, 14.0);
    drawBarrel(ctx, s * 14.8, 7.5, 9.8, 2.5, p.accent, locked, hitFlash);
    drawBarrel(ctx, s * 18.2, 7.5, 9.8, 2.5, p.accent, locked, hitFlash);
  }

  // Layer 2: Massive multi-tiered dreadnought hull with thick wedged prow ram
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.6;
  mirrorPoly(ctx, [
    [0, 19.5], // armored prow ram tip
    [7.2, 15.0],
    [13.8, 9.5],
    [15.4, -8.5],
    [12.5, -16.8],
    [0, -17.5],
  ]);
  ctx.fill();
  ctx.stroke();

  // Layer 3: Raised second-tier armored citadel deck + ram cheek plates + panel seams
  ctx.fillStyle = p.hullMid;
  mirrorPoly(ctx, [
    [0, 16.4],
    [5.6, 11.8],
    [10.8, 6.2],
    [11.4, -10.5],
    [7.6, -14.2],
    [0, -14.6],
  ]);
  ctx.fill();
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Third tier upper spine armor
  ctx.fillStyle = p.hullLight;
  mirrorPoly(ctx, [
    [0, 10.5],
    [5.8, 5.2],
    [6.4, -11.0],
    [0, -12.0],
  ]);
  ctx.fill();

  if (!locked) {
    // Glowing orange reactor vents & ram edge trim
    ctx.fillStyle = p.accent;
    ctx.fillRect(-9.2, -9.0, 2.2, 11.5);
    ctx.fillRect(7.0, -9.0, 2.2, 11.5);
    drawPanelBevel(ctx, -10, -2.5, 10, -2.5, locked);
    drawPanelBevel(ctx, -8, 4.5, 8, 4.5, locked);

    // Prow ram energy heat edge
    ctx.strokeStyle = meleeFlash > 0 ? '#FFFFFF' : '#FDBA74';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-6.8, 14.8);
    ctx.lineTo(0, 19.5);
    ctx.lineTo(6.8, 14.8);
    ctx.stroke();
  }

  // Layer 4: Armored dreadnought bridge visor + dorsal reactor grille
  ctx.fillStyle = locked ? '#1E293B' : '#090D16';
  ctx.fillRect(-4.6, 2.8, 9.2, 3.8);
  if (!locked) {
    ctx.fillStyle = hitFlash ? '#FFFFFF' : '#FB7185';
    ctx.fillRect(-3.8, 3.6, 7.6, 2.2);
    // Reactor grille
    softGlow(ctx, 0, -6.5, 6.2, '#F97316', 0.34);
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(-3.0, -8.5, 6.0, 4.0);
    ctx.fillStyle = '#090D16';
    ctx.fillRect(-3.0, -7.2, 6.0, 0.9);
    ctx.fillRect(-3.0, -5.6, 6.0, 0.9);
  }

  if (elite && !locked) drawEliteCommandTrim(ctx, 20.5, 16, -15, time);
  if (muzzleFlash > 0 && !locked) {
    drawMuzzleFlash(ctx, -16.5, 17.8, muzzleFlash, '#FB923C', 7.5);
    drawMuzzleFlash(ctx, 16.5, 17.8, muzzleFlash, '#FB923C', 7.5);
  }
}

// ---------------------------------------------------------------------------
// B. ARTILLERY & BOMBERS (mortar, incubator, brood_queen)
// ---------------------------------------------------------------------------

/** 9. Мортира (mortar) — wide siege artillery barge with opening mortar silo doors & heavy flank engines */
function drawMortarShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false, bayCharge = 0, muzzleFlash = 0 } = opts;
  const p = resolvePalette(
    {
      hullDark: '#261C18',
      hullMid: '#3E2D24',
      hullLight: '#634739',
      accent: '#FB923C',
      glow: '#F97316',
      flameOuter: '#F97316',
      flameCore: '#FEF08A',
    },
    opts
  );

  drawThruster(ctx, -11.5, -13.5, 5.6, elite ? 13 : 9.5, p.flameOuter, p.flameCore, time, 0.4, locked);
  drawThruster(ctx, 11.5, -13.5, 5.6, elite ? 13 : 9.5, p.flameOuter, p.flameCore, time, 2.2, locked);

  // Layer 2: Wide armored siege barge hull
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.5;
  mirrorPoly(ctx, [
    [0, 14.0],
    [10.5, 13.0],
    [16.2, 6.2],
    [16.6, -9.0],
    [13.0, -13.8],
    [6.5, -12.5],
    [0, -13.5],
  ]);
  ctx.fill();
  ctx.stroke();

  // Layer 3: Upper deck armor & stabilizer clamps
  ctx.fillStyle = p.hullMid;
  mirrorPoly(ctx, [
    [0, 11.2],
    [8.8, 10.2],
    [13.4, 4.5],
    [13.2, -8.5],
    [0, -10.4],
  ]);
  ctx.fill();
  drawPanelBevel(ctx, -12, 4.5, 12, 4.5, locked);

  // Layer 5: Central dorsal mortar launch silo with sliding armored doors + orange inner glow
  const openAmt = Math.max(0.2, Math.min(1, bayCharge + muzzleFlash));
  ctx.fillStyle = locked ? '#0F172A' : '#1C0D07';
  ctx.strokeStyle = locked ? '#334155' : '#EA580C';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(0, 0.5, 7.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!locked) {
    softGlow(ctx, 0, 0.5, 6.5 + openAmt * 4.5, '#F97316', 0.28 + openAmt * 0.45);
    // Heavy stubby mortar bore inside silo
    ctx.fillStyle = '#090D16';
    ctx.beginPath();
    ctx.arc(0, 0.5, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = openAmt > 0.55 ? '#FEF08A' : '#FB923C';
    ctx.beginPath();
    ctx.arc(0, 0.5, 2.4 + openAmt * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sliding armored silo shutters opening outwards
  const slide = openAmt * 4.2;
  ctx.fillStyle = p.hullLight;
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1;
  ctx.fillRect(-7.2 - slide, -4.2, 4.2, 9.4);
  ctx.strokeRect(-7.2 - slide, -4.2, 4.2, 9.4);
  ctx.fillRect(3.0 + slide, -4.2, 4.2, 9.4);
  ctx.strokeRect(3.0 + slide, -4.2, 4.2, 9.4);

  // Forward targeting optics
  drawCanopy(ctx, 0, 10.6, 3.2, 1.8, '#FB923C', locked, hitFlash);

  if (elite && !locked) drawEliteCommandTrim(ctx, 16.8, 12, -12, time);
  if (muzzleFlash > 0 && !locked) {
    drawMuzzleFlash(ctx, 0, 5.5, muzzleFlash, '#FB923C', 9.0);
  }
}

/** 10. Инкубатор (incubator) — armored EMP & drone-pod bomber barge with dual glowing bays */
function drawIncubatorShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false, bayCharge = 0 } = opts;
  const p = resolvePalette(
    {
      hullDark: '#1E162E',
      hullMid: '#31234D',
      hullLight: '#4E397A',
      accent: '#A855F7',
      glow: '#4ADE80',
      flameOuter: '#A855F7',
      flameCore: '#E9D5FF',
    },
    opts
  );

  drawThruster(ctx, -10.5, -14.5, 5.2, elite ? 13 : 9.5, p.flameOuter, p.flameCore, time, 0.2, locked);
  drawThruster(ctx, 10.5, -14.5, 5.2, elite ? 13 : 9.5, p.flameOuter, p.flameCore, time, 1.8, locked);

  // Layer 2: Wide heavy armored barge with curved forward launch mandibles
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.5;
  mirrorPoly(ctx, [
    [0, 12.0],
    [7.2, 14.5],
    [15.8, 9.0],
    [17.2, -5.5],
    [13.4, -14.5],
    [5.8, -13.0],
    [0, -14.2],
  ]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.hullMid;
  mirrorPoly(ctx, [
    [0, 9.8],
    [11.8, 7.5],
    [13.6, -6.5],
    [0, -11.5],
  ]);
  ctx.fill();

  // Layer 5: Dual glowing bio-mech launch bays + side EMP emitters
  const glowAmt = 0.4 + Math.sin(time * 6) * 0.2 + bayCharge * 0.4;
  for (const s of [-1, 1] as const) {
    ctx.fillStyle = '#090D16';
    ctx.fillRect(s > 0 ? 3.2 : -9.8, -6.2, 6.6, 13.0);
    if (!locked) {
      ctx.fillStyle = '#4ADE80';
      ctx.globalAlpha = Math.min(1, glowAmt);
      ctx.fillRect(s > 0 ? 4.4 : -8.6, -4.8, 4.2, 10.2);
      ctx.globalAlpha = 1;
      // Visible cocoon pods
      ctx.fillStyle = '#BBF7D0';
      ctx.beginPath();
      ctx.arc(s * 6.5, -1.8, 1.7, 0, Math.PI * 2);
      ctx.arc(s * 6.5, 3.0, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
    drawBarrel(ctx, s * 13.8, 6.2, 6.0, 2.0, p.accent, locked, hitFlash);
  }

  // Layer 4: Central AI command dome
  drawCanopy(ctx, 0, 2.5, 2.8, 4.8, '#C084FC', locked, hitFlash);
  if (elite && !locked) drawEliteCommandTrim(ctx, 17.5, 13, -13, time);
}

/** 11. Королева выводка (brood_queen) — massive three-bay matriarch siege carrier with triple launch chutes & escort cannons */
function drawBroodQueenShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false, bayCharge = 0 } = opts;
  const p = resolvePalette(
    {
      hullDark: '#261229',
      hullMid: '#431C4A',
      hullLight: '#6F2D7A',
      accent: '#E879F9',
      glow: '#F0ABFC',
      flameOuter: '#D946EF',
      flameCore: '#FDF4FF',
    },
    opts
  );

  // Layer 1: Triple rear engines
  drawThruster(ctx, -11.5, -16.5, 5.2, elite ? 14 : 10, p.flameOuter, p.flameCore, time, 0.1, locked);
  drawThruster(ctx, 0, -17.5, 6.8, elite ? 15.5 : 11.5, p.flameOuter, p.flameCore, time, 1.2, locked);
  drawThruster(ctx, 11.5, -16.5, 5.2, elite ? 14 : 10, p.flameOuter, p.flameCore, time, 2.4, locked);

  // Layer 2: Wide ribbed matriarch dreadnought carapace
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.6;
  mirrorPoly(ctx, [
    [0, 17.5],
    [6.5, 15.2],
    [13.8, 13.2],
    [20.2, 4.8],
    [18.8, -9.8],
    [14.2, -16.2],
    [0, -17.2],
  ]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.hullMid;
  mirrorPoly(ctx, [
    [0, 14.5],
    [11.5, 10.2],
    [16.0, 2.2],
    [14.6, -10.8],
    [0, -14.2],
  ]);
  ctx.fill();

  // Layer 5: 3 open glowing launch bays (left, center, right) + flank defense cannons
  const bayGlow = 0.55 + bayCharge * 0.45 + Math.sin(time * 6) * 0.15;
  for (const bx of [-9.0, 0, 9.0]) {
    const by = bx === 0 ? 5.5 : 3.0;
    ctx.fillStyle = '#090D16';
    ctx.fillRect(bx - 3.0, by - 5.5, 6.0, 10.5);
    if (!locked) {
      ctx.fillStyle = '#E879F9';
      ctx.globalAlpha = Math.min(1, bayGlow);
      ctx.fillRect(bx - 2.0, by - 4.2, 4.0, 8.4);
      ctx.globalAlpha = 1;
    }
  }
  drawBarrel(ctx, -16.5, 5.5, 7.0, 2.1, p.accent, locked, hitFlash);
  drawBarrel(ctx, 16.5, 5.5, 7.0, 2.1, p.accent, locked, hitFlash);

  // Layer 4: Matriarch pulsing magenta crown-core
  if (!locked) {
    softGlow(ctx, 0, -6.0, 8.5, '#E879F9', 0.38);
  }
  drawCanopy(ctx, 0, -6.0, 4.2, 4.2, '#F0ABFC', locked, hitFlash);
  if (elite && !locked) drawEliteCommandTrim(ctx, 20.5, 15, -15, time);
}

// ---------------------------------------------------------------------------
// C. ASSAULT RAMMERS (berserker, rammer, breaker)
// ---------------------------------------------------------------------------

/** 12. Берсерк (berserker) — aggressive wedge striker with glowing nose saw-blades & roaring afterburners */
function drawBerserkerShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false, hpRatio = 1, meleeFlash = 0 } = opts;
  const enraged = hpRatio < 0.52 || Boolean(opts.afterburnerBoost);
  const p = resolvePalette(
    {
      hullDark: '#261419',
      hullMid: '#451C25',
      hullLight: '#752939',
      accent: enraged ? '#FEF08A' : '#EF4444',
      glow: '#FB7185',
      flameOuter: enraged ? '#F43F5E' : '#F97316',
      flameCore: '#FFFFFF',
    },
    opts
  );

  // Layer 1: Huge twin afterburners flaring longer when enraged
  const flameLen = (elite ? 14 : 10) + (enraged ? 9 : 0);
  drawThruster(ctx, -6.5, -13.0, 5.6, flameLen, p.flameOuter, p.flameCore, time, 0.3, locked);
  drawThruster(ctx, 6.5, -13.0, 5.6, flameLen, p.flameOuter, p.flameCore, time, 1.6, locked);

  // Layer 5 (front): Incandescent serrated energy ram blades
  for (const s of [-1, 1] as const) {
    ctx.fillStyle = locked ? '#475569' : hitFlash || meleeFlash > 0 ? '#FFFFFF' : '#F97316';
    ctx.strokeStyle = locked ? '#1E293B' : '#FEF08A';
    ctx.lineWidth = 1.1;
    poly(ctx, [
      [s * 2.5, 9.5],
      [s * 7.8, 18.2],
      [s * 10.8, 12.0],
      [s * 7.6, 5.5],
    ]);
    ctx.fill();
    ctx.stroke();
  }

  // Layer 2: Aggressive forward-swept wedge fuselage
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.45;
  mirrorPoly(ctx, [
    [0, 14.2],
    [7.2, 8.8],
    [14.8, 2.2],
    [13.2, -9.8],
    [8.2, -13.4],
    [0, -10.8],
  ]);
  ctx.fill();
  ctx.stroke();

  // Layer 3: Crimson-metal dorsal plates
  ctx.fillStyle = p.hullMid;
  mirrorPoly(ctx, [
    [0, 11.8],
    [5.8, 6.5],
    [10.0, -7.8],
    [0, -9.2],
  ]);
  ctx.fill();
  drawPanelBevel(ctx, -8.5, -1.5, 8.5, -1.5, locked);

  // Layer 4: Angry slit AI optic visor
  if (!locked) {
    if (enraged) softGlow(ctx, 0, 2.5, 9.5, '#EF4444', 0.38);
    ctx.fillStyle = enraged ? '#FEF08A' : '#FB7185';
    poly(ctx, [
      [0, 5.2],
      [5.4, 2.2],
      [4.2, 0.2],
      [0, 2.4],
      [-4.2, 0.2],
      [-5.4, 2.2],
    ]);
    ctx.fill();
  }

  if (elite && !locked) drawEliteCommandTrim(ctx, 15.0, 15, -12, time);
}

/** 13. Таранный мех (rammer) — heavy bull-nose assault ram ship with superheated twin plough blades & triple surge boosters */
function drawRammerShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false, afterburnerBoost = false, meleeFlash = 0 } = opts;
  const p = resolvePalette(
    {
      hullDark: '#241A16',
      hullMid: '#3F2A22',
      hullLight: '#694537',
      accent: '#F97316',
      glow: '#FDBA74',
      flameOuter: '#F97316',
      flameCore: '#FFFBEB',
    },
    opts
  );

  // Layer 1: Massive central + flank booster nozzles
  const boost = afterburnerBoost ? 10 : 0;
  drawThruster(ctx, -9.5, -14.5, 5.2, (elite ? 13 : 9) + boost * 0.8, p.flameOuter, p.flameCore, time, 0.5, locked);
  drawThruster(ctx, 0, -15.5, 7.4, (elite ? 15 : 11) + boost, '#EF4444', '#FFFFFF', time, 1.5, locked);
  drawThruster(ctx, 9.5, -14.5, 5.2, (elite ? 13 : 9) + boost * 0.8, p.flameOuter, p.flameCore, time, 2.5, locked);

  // Layer 5: Giant superheated wedge plough ram blades
  ctx.fillStyle = locked ? '#334155' : hitFlash || meleeFlash > 0 ? '#FFFFFF' : '#EA580C';
  ctx.strokeStyle = locked ? '#1E293B' : '#FEF08A';
  ctx.lineWidth = 1.4;
  mirrorPoly(ctx, [
    [0, 21.0],
    [13.5, 11.8],
    [15.8, 5.2],
    [9.2, 8.8],
    [0, 14.0],
  ]);
  ctx.fill();
  ctx.stroke();

  // Layer 2: Thick armored chassis
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.5;
  mirrorPoly(ctx, [
    [0, 14.5],
    [10.2, 9.5],
    [15.4, 2.0],
    [14.2, -11.5],
    [10.6, -15.0],
    [0, -15.6],
  ]);
  ctx.fill();
  ctx.stroke();

  // Layer 3: Layered heavy cheek armor
  ctx.fillStyle = p.hullMid;
  mirrorPoly(ctx, [
    [0, 12.0],
    [8.2, 7.2],
    [10.6, -9.8],
    [0, -12.4],
  ]);
  ctx.fill();
  drawPanelBevel(ctx, -10.2, -3.2, 10.2, -3.2, locked);

  // Layer 4: Recessed armored bridge slit
  drawCanopy(ctx, 0, 2.8, 4.2, 2.0, '#FDBA74', locked, hitFlash);
  if (elite && !locked) drawEliteCommandTrim(ctx, 16.0, 16, -13, time);
}

/** 14. Разрушитель (breaker) — anti-wall siege striker with twin resonance jackhammer pincers */
function drawBreakerShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false, meleeFlash = 0 } = opts;
  const p = resolvePalette(
    {
      hullDark: '#26151C',
      hullMid: '#44202D',
      hullLight: '#6F3147',
      accent: '#F43F5E',
      glow: '#FDA4AF',
      flameOuter: '#F43F5E',
      flameCore: '#FEF08A',
    },
    opts
  );

  drawThruster(ctx, -8.5, -14.8, 5.6, elite ? 14 : 10.5, p.flameOuter, p.flameCore, time, 0.2, locked);
  drawThruster(ctx, 8.5, -14.8, 5.6, elite ? 14 : 10.5, p.flameOuter, p.flameCore, time, 2.1, locked);

  // Layer 5: Vibrating twin resonance demolition jackhammer blades
  const vib = Math.sin(time * 42) * 1.1;
  for (const s of [-1, 1] as const) {
    ctx.fillStyle = locked ? '#334155' : hitFlash || meleeFlash > 0 ? '#FFFFFF' : '#E11D48';
    ctx.strokeStyle = locked ? '#1E293B' : '#FFE4E6';
    ctx.lineWidth = 1.2;
    poly(ctx, [
      [s * 4.2, 8.5],
      [s * 9.8, 10.5],
      [s * 8.2, 19.2 + vib],
      [s * 3.6, 17.5 + vib],
    ]);
    ctx.fill();
    ctx.stroke();
  }

  // Layer 2: Heavy siege bulkhead hull
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.5;
  mirrorPoly(ctx, [
    [0, 12.2],
    [11.5, 10.5],
    [16.2, 2.5],
    [15.0, -10.5],
    [11.2, -15.0],
    [0, -14.5],
  ]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.hullMid;
  mirrorPoly(ctx, [
    [0, 10.0],
    [9.4, 7.8],
    [11.5, -9.8],
    [0, -11.8],
  ]);
  ctx.fill();

  if (!locked) {
    // Resonance arc crackling between the twin jackhammers
    ctx.strokeStyle = '#FDA4AF';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-4.0, 15.5);
    ctx.lineTo(0, 14.5 + Math.sin(time * 36) * 2.2);
    ctx.lineTo(4.0, 15.5);
    ctx.stroke();
  }

  drawCanopy(ctx, 0, 1.5, 3.6, 2.8, '#FB7185', locked, hitFlash);
  if (elite && !locked) drawEliteCommandTrim(ctx, 16.5, 14, -14, time);
}

// ---------------------------------------------------------------------------
// D. EW & SUPPORT CRUISERS (jammer, leech, siphon, chrono, linker, shield_proj)
// ---------------------------------------------------------------------------

/** 15. Глушитель (jammer) — asymmetric EW cruiser with rotating radar dish & long jamming antennae */
function drawJammerShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false } = opts;
  const p = resolvePalette(
    {
      hullDark: '#1E172E',
      hullMid: '#33264F',
      hullLight: '#554185',
      accent: '#F43F5E',
      glow: '#A855F7',
      flameOuter: '#A855F7',
      flameCore: '#F3E8FF',
    },
    opts
  );

  drawThruster(ctx, -6.0, -13.0, 4.2, elite ? 12 : 8.5, p.flameOuter, p.flameCore, time, 0.3, locked);
  drawThruster(ctx, 5.2, -11.5, 3.6, elite ? 10 : 7.0, p.flameOuter, p.flameCore, time, 1.9, locked);

  // Layer 2: Asymmetric hacker-cruiser silhouette (bulky radar pod left, long antenna boom right)
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.4;
  poly(ctx, [
    [-1.5, 14.5],
    [5.5, 11.2],
    [11.5, 4.0],
    [10.2, -9.8],
    [4.0, -12.2],
    [-4.5, -13.8],
    [-13.8, -8.5],
    [-14.5, 3.8],
    [-8.5, 11.2],
  ]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.hullMid;
  poly(ctx, [
    [-1.0, 11.4],
    [4.8, 8.2],
    [7.4, -7.8],
    [-8.5, -9.6],
    [-10.4, 2.5],
  ]);
  ctx.fill();

  // Layer 5a: Rotating parabolic radar dish on port hull
  ctx.save();
  ctx.translate(-6.8, -1.2);
  ctx.rotate(time * 2.4);
  ctx.strokeStyle = locked ? '#475569' : '#E2E8F0';
  ctx.fillStyle = locked ? '#1E293B' : '#4C1D95';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, 5.0, -Math.PI * 0.65, Math.PI * 0.65);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = p.accent;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(5.6, 0);
  ctx.stroke();
  ctx.restore();

  // Layer 5b: Long twin forward EW jamming antennae on starboard hull with blinking red emitters
  ctx.strokeStyle = locked ? '#475569' : '#94A3B8';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(6.2, 6.5);
  ctx.lineTo(8.5, 17.5);
  ctx.moveTo(9.8, 2.8);
  ctx.lineTo(13.2, 14.2);
  ctx.stroke();
  if (!locked) {
    const blink = Math.sin(time * 12) > 0;
    ctx.fillStyle = blink ? '#F43F5E' : '#F472B6';
    ctx.beginPath();
    ctx.arc(8.5, 17.5, 1.9, 0, Math.PI * 2);
    ctx.arc(13.2, 14.2, 1.6, 0, Math.PI * 2);
    ctx.fill();

    // Subtle concentric red interference arc radiating from antenna
    const waveR = 3.5 + ((time * 14) % 9);
    ctx.strokeStyle = '#F43F5E';
    ctx.globalAlpha = Math.max(0, 0.72 - ((time * 14) % 9) / 11);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(8.5, 17.5, waveR, 0, Math.PI);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  drawCanopy(ctx, 1.8, 4.2, 2.2, 3.6, '#F472B6', locked, hitFlash);
  if (elite && !locked) drawEliteCommandTrim(ctx, 14.8, 14, -12, time);
}

/** 16. Пиявка (leech) — sleek energy-drainer frigate with curved forward siphon prongs & magenta capacitor rings */
function drawLeechShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false } = opts;
  const p = resolvePalette(
    {
      hullDark: '#231325',
      hullMid: '#3C1D40',
      hullLight: '#64306B',
      accent: '#EC4899',
      glow: '#F472B6',
      flameOuter: '#EC4899',
      flameCore: '#FCE7F3',
    },
    opts
  );

  drawThruster(ctx, -4.2, -13.0, 3.6, elite ? 12 : 8.5, p.flameOuter, p.flameCore, time, 0.4, locked);
  drawThruster(ctx, 4.2, -13.0, 3.6, elite ? 12 : 8.5, p.flameOuter, p.flameCore, time, 2.0, locked);

  // Layer 5: Curved forward siphon energy prongs
  for (const s of [-1, 1] as const) {
    ctx.fillStyle = p.hullDark;
    ctx.strokeStyle = locked ? '#334155' : p.accent;
    ctx.lineWidth = 1.25;
    poly(ctx, [
      [s * 4.5, 6.0],
      [s * 10.5, 10.5],
      [s * 7.2, 17.2],
      [s * 4.2, 15.8],
      [s * 6.5, 10.8],
      [s * 2.5, 7.5],
    ]);
    ctx.fill();
    ctx.stroke();
  }

  // Layer 2 & 3: Sleek elongated drainer fuselage with glowing capacitor ribs
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.4;
  mirrorPoly(ctx, [
    [0, 10.2],
    [6.8, 7.2],
    [11.2, -2.0],
    [8.2, -12.5],
    [0, -13.5],
  ]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.hullMid;
  mirrorPoly(ctx, [
    [0, 8.5],
    [5.2, 5.2],
    [6.6, -10.5],
    [0, -11.2],
  ]);
  ctx.fill();

  if (!locked) {
    // Pulsing energy capacitor rings down the spine
    for (let i = 0; i < 3; i++) {
      const cy = -7.2 + i * 4.5;
      const glow = 0.55 + Math.sin(time * 9 - i * 1.4) * 0.4;
      ctx.fillStyle = '#F472B6';
      ctx.globalAlpha = glow;
      ctx.fillRect(-3.8, cy, 7.6, 2.0);
    }
    ctx.globalAlpha = 1;
    // Siphon focus orb between prongs
    softGlow(ctx, 0, 13.8, 5.5, '#EC4899', 0.42);
    ctx.fillStyle = '#FCE7F3';
    ctx.beginPath();
    ctx.arc(0, 13.8, 2.0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawCanopy(ctx, 0, 5.2, 2.2, 2.8, '#F472B6', locked, hitFlash);
  if (elite && !locked) drawEliteCommandTrim(ctx, 11.5, 14, -12, time);
}

/** 17. Поглотитель щита (siphon) — heavy armored shield-vampire cruiser with dual energy-collector coils */
function drawSiphonShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false } = opts;
  const p = resolvePalette(
    {
      hullDark: '#171830',
      hullMid: '#282B54',
      hullLight: '#43488A',
      accent: '#818CF8',
      glow: '#C084FC',
      flameOuter: '#6366F1',
      flameCore: '#E0E7FF',
    },
    opts
  );

  drawThruster(ctx, -7.8, -14.2, 4.6, elite ? 13 : 9.2, p.flameOuter, p.flameCore, time, 0.2, locked);
  drawThruster(ctx, 7.8, -14.2, 4.6, elite ? 13 : 9.2, p.flameOuter, p.flameCore, time, 2.2, locked);

  // Layer 2: Heavy twin-nacelle vampire cruiser
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.45;
  mirrorPoly(ctx, [
    [0, 10.5],
    [6.5, 9.2],
    [13.8, 12.2],
    [15.6, 2.2],
    [13.2, -11.5],
    [8.8, -14.5],
    [0, -13.5],
  ]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.hullMid;
  mirrorPoly(ctx, [
    [0, 8.8],
    [8.8, 6.2],
    [10.2, -10.0],
    [0, -11.2],
  ]);
  ctx.fill();

  // Layer 5: Twin energy-collector coils on forward horns + glowing indigo capacitor tanks
  for (const s of [-1, 1] as const) {
    drawBarrel(ctx, s * 11.2, 8.2, 7.5, 2.4, p.glow, locked, hitFlash);
    if (!locked) {
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(s * 9.0, 11.0);
      ctx.lineTo(s * 13.4, 11.0);
      ctx.moveTo(s * 9.0, 13.6);
      ctx.lineTo(s * 13.4, 13.6);
      ctx.stroke();

      // Side energy storage tank
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(s > 0 ? 7.8 : -11.0, -7.2, 3.2, 9.5);
    }
  }

  // Layer 4: Pulsing central drain reactor
  if (!locked) softGlow(ctx, 0, 1.0, 7.5, '#818CF8', 0.36);
  drawCanopy(ctx, 0, 1.0, 3.2, 4.2, '#C084FC', locked, hitFlash);
  if (elite && !locked) drawEliteCommandTrim(ctx, 15.8, 13, -13, time);
}

/** 18. Хроно-ползун (chrono) — asymmetric temporal cruiser with spinning chronometric coil ring */
function drawChronoShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false } = opts;
  const p = resolvePalette(
    {
      hullDark: '#171A33',
      hullMid: '#29305C',
      hullLight: '#4A559E',
      accent: '#818CF8',
      glow: '#38BDF8',
      flameOuter: '#38BDF8',
      flameCore: '#E0F2FE',
    },
    opts
  );

  drawThruster(ctx, -5.5, -13.0, 4.2, elite ? 12 : 8.5, p.flameOuter, p.flameCore, time, 0.5, locked);
  drawThruster(ctx, 5.5, -13.0, 4.2, elite ? 12 : 8.5, p.flameOuter, p.flameCore, time, 2.3, locked);

  // Layer 2: Sleek temporal hull with wide curved gyro-wings
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.4;
  mirrorPoly(ctx, [
    [0, 14.8],
    [5.2, 10.5],
    [14.2, 3.0],
    [13.0, -7.5],
    [7.2, -13.2],
    [0, -12.0],
  ]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.hullMid;
  mirrorPoly(ctx, [
    [0, 12.2],
    [4.4, 7.2],
    [8.2, -9.2],
    [0, -10.0],
  ]);
  ctx.fill();

  // Layer 5: Twin forward phase-beam emitter needles + spinning chronometric coil ring
  drawBarrel(ctx, -6.2, 7.2, 7.2, 1.8, p.glow, locked, hitFlash);
  drawBarrel(ctx, 6.2, 7.2, 7.2, 1.8, p.glow, locked, hitFlash);

  if (!locked) {
    ctx.save();
    ctx.rotate(time * 2.8);
    ctx.strokeStyle = '#A5B4FC';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    ctx.arc(0, -0.5, 7.8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Hourglass temporal reactor core
    softGlow(ctx, 0, -0.5, 6.5, '#818CF8', 0.36);
    ctx.fillStyle = '#E0E7FF';
    poly(ctx, [
      [-3.2, -4.0],
      [3.2, -4.0],
      [0, -0.5],
      [3.2, 3.0],
      [-3.2, 3.0],
      [0, -0.5],
    ]);
    ctx.fill();
  }

  if (elite && !locked) drawEliteCommandTrim(ctx, 14.5, 14, -12, time);
}

/** 19. Связник (linker) — tactical relay cruiser with glowing central distribution node & 3 outstretched tether antennae */
function drawLinkerShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false } = opts;
  const p = resolvePalette(
    {
      hullDark: '#12242E',
      hullMid: '#1F3E4F',
      hullLight: '#336580',
      accent: '#22D3EE',
      glow: '#67E8F9',
      flameOuter: '#06B6D4',
      flameCore: '#CFFAFE',
    },
    opts
  );

  drawThruster(ctx, -6.0, -12.5, 4.0, elite ? 12 : 8.5, p.flameOuter, p.flameCore, time, 0.3, locked);
  drawThruster(ctx, 6.0, -12.5, 4.0, elite ? 12 : 8.5, p.flameOuter, p.flameCore, time, 1.9, locked);

  // Layer 2: Tri-boom relay cruiser hull
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.4;
  mirrorPoly(ctx, [
    [0, 14.0],
    [4.6, 9.2],
    [14.8, 5.2],
    [13.4, -3.5],
    [8.2, -12.8],
    [0, -11.5],
  ]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.hullMid;
  mirrorPoly(ctx, [
    [0, 11.2],
    [5.8, 5.2],
    [7.2, -9.8],
    [0, -9.8],
  ]);
  ctx.fill();

  // Layer 5: 3 outstretched energy-tether emitter antennae
  const tips: [number, number][] = [
    [0, 16.5],
    [-16.2, 3.0],
    [16.2, 3.0],
  ];
  ctx.strokeStyle = locked ? '#475569' : '#94A3B8';
  ctx.lineWidth = 1.6;
  for (const [tx, ty] of tips) {
    ctx.beginPath();
    ctx.moveTo(0, 1.0);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    if (!locked) {
      ctx.fillStyle = p.glow;
      ctx.beginPath();
      ctx.arc(tx, ty, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Layer 4: Central cyan energy distribution hub
  if (!locked) softGlow(ctx, 0, 1.0, 8.2, '#22D3EE', 0.36);
  drawCanopy(ctx, 0, 1.0, 3.8, 3.8, '#67E8F9', locked, hitFlash);
  if (elite && !locked) drawEliteCommandTrim(ctx, 15.5, 14, -12, time);
}

/** 20. Генератор щита (shield_proj) — support projector corvette with wide parabolic emitter dish & capacitor pylons */
function drawShieldProjShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false } = opts;
  const p = resolvePalette(
    {
      hullDark: '#132131',
      hullMid: '#213B57',
      hullLight: '#36608C',
      accent: '#38BDF8',
      glow: '#7DD3FC',
      flameOuter: '#0EA5E9',
      flameCore: '#E0F2FE',
    },
    opts
  );

  drawThruster(ctx, -6.5, -13.0, 4.4, elite ? 12 : 8.5, p.flameOuter, p.flameCore, time, 0.2, locked);
  drawThruster(ctx, 6.5, -13.0, 4.4, elite ? 12 : 8.5, p.flameOuter, p.flameCore, time, 2.1, locked);

  // Layer 2: Support projector hull
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.4;
  mirrorPoly(ctx, [
    [0, 10.0],
    [8.2, 11.2],
    [14.2, 5.2],
    [13.0, -9.2],
    [8.4, -13.2],
    [0, -12.2],
  ]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.hullMid;
  mirrorPoly(ctx, [
    [0, 8.0],
    [8.8, 4.5],
    [9.2, -9.8],
    [0, -10.5],
  ]);
  ctx.fill();

  // Layer 5: Wide parabolic front barrier-projector dish & emitter focus
  ctx.strokeStyle = locked ? '#475569' : '#BAE6FD';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 13.5, 9.2, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();

  if (!locked) {
    softGlow(ctx, 0, 12.2, 7.0, '#38BDF8', 0.36);
    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.arc(0, 11.6, 2.4, 0, Math.PI * 2);
    ctx.fill();

    // Pulsing projected wave arc ahead of dish
    const rWave = 11.5 + ((time * 12) % 6);
    ctx.strokeStyle = '#38BDF8';
    ctx.globalAlpha = Math.max(0, 0.75 - ((time * 12) % 6) / 7);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 7.0, rWave, Math.PI * 0.25, Math.PI * 0.75);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  drawCanopy(ctx, 0, -2.5, 2.6, 3.8, '#38BDF8', locked, hitFlash);
  if (elite && !locked) drawEliteCommandTrim(ctx, 14.5, 12, -12, time);
}

// ---------------------------------------------------------------------------
// E. STEALTH & MIRROR INTERCEPTORS (stealth, warper, mirror, reflector)
// ---------------------------------------------------------------------------

/** 21. Фантом (stealth) — sharp faceted obsidian stealth interceptor with sawtooth wing edges & recessed twin nose lasers */
function drawStealthShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false, muzzleFlash = 0 } = opts;
  const p = resolvePalette(
    {
      hullDark: '#131924',
      hullMid: '#232D3F',
      hullLight: '#3E4F6B',
      accent: '#94A3B8',
      glow: '#38BDF8',
      flameOuter: '#64748B',
      flameCore: '#E2E8F0',
    },
    opts
  );

  // Layer 1: Low-signature recessed stealth thrusters
  drawThruster(ctx, -3.6, -11.0, 3.2, elite ? 10 : 6.5, p.flameOuter, p.flameCore, time, 0.2, locked);
  drawThruster(ctx, 3.6, -11.0, 3.2, elite ? 10 : 6.5, p.flameOuter, p.flameCore, time, 1.7, locked);

  // Layer 5: Recessed twin nose laser emitters
  drawBarrel(ctx, -3.5, 8.2, 5.8, 1.5, '#FB7185', locked, hitFlash);
  drawBarrel(ctx, 3.5, 8.2, 5.8, 1.5, '#FB7185', locked, hitFlash);

  // Layer 2: Faceted flying-wing B-2 / F-117 sawtooth stealth silhouette
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = locked ? '#334155' : 'rgba(148, 163, 184, 0.75)';
  ctx.lineWidth = 1.25;
  mirrorPoly(ctx, [
    [0, 15.8],
    [5.2, 7.8],
    [15.4, -0.5],
    [13.6, -7.8],
    [8.2, -5.5],
    [5.6, -11.5],
    [0, -8.5],
  ]);
  ctx.fill();
  ctx.stroke();

  // Layer 3: Sharp geometric stealth facets (two-tone angled plates)
  ctx.fillStyle = p.hullMid;
  poly(ctx, [
    [0, 14.5],
    [4.6, 7.0],
    [13.2, -0.8],
    [0, -7.2],
  ]);
  ctx.fill();
  ctx.fillStyle = p.hullLight;
  poly(ctx, [
    [0, 14.5],
    [-4.6, 7.0],
    [-13.2, -0.8],
    [0, -7.2],
  ]);
  ctx.globalAlpha = 0.55;
  ctx.fill();
  ctx.globalAlpha = 1;

  // Layer 4: Sharp narrow stealth visor
  drawCanopy(ctx, 0, 3.2, 1.8, 4.2, '#FB7185', locked, hitFlash);
  if (elite && !locked) drawEliteCommandTrim(ctx, 15.5, 14, -10, time);
  if (muzzleFlash > 0 && !locked) {
    drawMuzzleFlash(ctx, -3.5, 14.5, muzzleFlash, '#FB7185', 4.8);
    drawMuzzleFlash(ctx, 3.5, 14.5, muzzleFlash, '#FB7185', 4.8);
  }
}

/** 22. Исказитель (warper) — split-tail spatial interceptor with forward-swept phase needles & rift core */
function drawWarperShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false, muzzleFlash = 0 } = opts;
  const p = resolvePalette(
    {
      hullDark: '#1E1433',
      hullMid: '#372261',
      hullLight: '#603CA6',
      accent: '#C084FC',
      glow: '#E879F9',
      flameOuter: '#C084FC',
      flameCore: '#FAF5FF',
    },
    opts
  );

  drawThruster(ctx, -6.4, -12.5, 3.8, elite ? 12.5 : 9.0, p.flameOuter, p.flameCore, time, 0.3, locked);
  drawThruster(ctx, 6.4, -12.5, 3.8, elite ? 12.5 : 9.0, p.flameOuter, p.flameCore, time, 1.8, locked);

  // Layer 2: Split-tail forward-swept crescent interceptor
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.4;
  mirrorPoly(ctx, [
    [0, 12.5],
    [4.4, 9.5],
    [11.8, 13.8], // forward phase needle wingtip
    [14.2, 4.0],
    [10.8, -10.8],
    [6.5, -13.2],
    [2.8, -7.2],
    [0, -9.2],
  ]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.hullMid;
  mirrorPoly(ctx, [
    [0, 10.6],
    [4.6, 6.4],
    [9.4, -8.0],
    [0, -6.8],
  ]);
  ctx.fill();

  // Layer 5: Forward phase-lance needles
  drawBarrel(ctx, -11.4, 11.2, 5.2, 1.6, p.glow, locked, hitFlash);
  drawBarrel(ctx, 11.4, 11.2, 5.2, 1.6, p.glow, locked, hitFlash);

  // Layer 4: Glowing vertical rift-core slit
  if (!locked) {
    softGlow(ctx, 0, 1.5, 7.2, '#C084FC', 0.38);
    ctx.fillStyle = '#FAF5FF';
    poly(ctx, [
      [0, 7.5],
      [2.2, 1.5],
      [0, -4.5],
      [-2.2, 1.5],
    ]);
    ctx.fill();
  }

  if (elite && !locked) drawEliteCommandTrim(ctx, 14.5, 14, -12, time);
  if (muzzleFlash > 0 && !locked) {
    drawMuzzleFlash(ctx, -11.4, 16.8, muzzleFlash, '#E879F9', 5.0);
    drawMuzzleFlash(ctx, 11.4, 16.8, muzzleFlash, '#E879F9', 5.0);
  }
}

/** 23. Зеркальный дрон (mirror) — faceted silver-chrome prismatic fighter with angled reflective armor panels & nose prism lasers */
function drawMirrorShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false, muzzleFlash = 0 } = opts;
  const p = resolvePalette(
    {
      hullDark: '#334155',
      hullMid: '#94A3B8',
      hullLight: '#E2E8F0',
      accent: '#F8FAFC',
      glow: '#38BDF8',
      flameOuter: '#38BDF8',
      flameCore: '#FFFFFF',
    },
    opts
  );

  drawThruster(ctx, -4.4, -12.0, 3.8, elite ? 12 : 8.5, p.flameOuter, p.flameCore, time, 0.2, locked);
  drawThruster(ctx, 4.4, -12.0, 3.8, elite ? 12 : 8.5, p.flameOuter, p.flameCore, time, 2.0, locked);

  drawBarrel(ctx, -4.2, 8.2, 6.2, 1.7, '#E0F2FE', locked, hitFlash);
  drawBarrel(ctx, 4.2, 8.2, 6.2, 1.7, '#E0F2FE', locked, hitFlash);

  // Layer 2: Faceted prismatic fighter hull
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = locked ? '#334155' : '#F8FAFC';
  ctx.lineWidth = 1.3;
  mirrorPoly(ctx, [
    [0, 15.8],
    [5.8, 9.2],
    [14.8, 3.2],
    [11.8, -8.5],
    [6.0, -12.4],
    [0, -10.5],
  ]);
  ctx.fill();
  ctx.stroke();

  // Layer 3: Angled mirror armor plates with sweeping specular sheen
  ctx.fillStyle = p.hullLight;
  poly(ctx, [
    [0, 14.5],
    [5.0, 8.4],
    [12.8, 2.8],
    [0, -2.0],
  ]);
  ctx.fill();

  ctx.fillStyle = p.hullMid;
  poly(ctx, [
    [0, 14.5],
    [-5.0, 8.4],
    [-12.8, 2.8],
    [0, -2.0],
  ]);
  ctx.fill();

  if (!locked) {
    // Traveling mirror glint highlight
    const glint = Math.sin(time * 4.5) * 6;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-6 + glint * 0.4, 5.5);
    ctx.lineTo(6 + glint * 0.4, -1.5);
    ctx.stroke();
  }

  drawCanopy(ctx, 0, 2.8, 2.2, 4.0, '#FB7185', locked, hitFlash);
  if (elite && !locked) drawEliteCommandTrim(ctx, 15.0, 14, -11, time);
  if (muzzleFlash > 0 && !locked) {
    drawMuzzleFlash(ctx, -4.2, 14.8, muzzleFlash, '#38BDF8', 5.0);
    drawMuzzleFlash(ctx, 4.2, 14.8, muzzleFlash, '#38BDF8', 5.0);
  }
}

/** 24. Зеркальщик (reflector) — heavy amber prismatic gunship with 2 angled front deflector mirror wings */
function drawReflectorShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false, reflectActive = false, muzzleFlash = 0 } = opts;
  const p = resolvePalette(
    {
      hullDark: '#261C15',
      hullMid: '#4A3321',
      hullLight: '#855733',
      accent: '#FB923C',
      glow: '#FDE047',
      flameOuter: '#F59E0B',
      flameCore: '#FEF9C3',
    },
    opts
  );

  drawThruster(ctx, -7.2, -13.2, 4.6, elite ? 12.5 : 9.0, p.flameOuter, p.flameCore, time, 0.3, locked);
  drawThruster(ctx, 7.2, -13.2, 4.6, elite ? 12.5 : 9.0, p.flameOuter, p.flameCore, time, 2.1, locked);

  // Layer 2: Wide armored prism gunship
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.45;
  mirrorPoly(ctx, [
    [0, 12.0],
    [10.2, 10.5],
    [16.2, 4.2],
    [13.4, -9.8],
    [8.2, -13.5],
    [0, -12.0],
  ]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.hullMid;
  mirrorPoly(ctx, [
    [0, 9.5],
    [8.8, 6.2],
    [9.8, -9.2],
    [0, -10.0],
  ]);
  ctx.fill();

  // Layer 5a: Central nose cannon
  drawBarrel(ctx, 0, 8.8, 6.8, 2.4, p.accent, locked, hitFlash);

  // Layer 5b: Twin angled reflective prism mirror wings at the front
  for (const s of [-1, 1] as const) {
    ctx.fillStyle = locked ? '#334155' : reflectActive ? '#FEF08A' : '#FDBA74';
    ctx.strokeStyle = locked ? '#1E293B' : '#FFFBEB';
    ctx.lineWidth = reflectActive ? 1.8 : 1.1;
    poly(ctx, [
      [s * 3.8, 12.5],
      [s * 15.2, 8.2],
      [s * 14.0, 4.5],
      [s * 4.2, 8.4],
    ]);
    ctx.fill();
    ctx.stroke();
  }

  // Active orange prismatic deflector barrier arc when reflecting!
  if (reflectActive && !locked) {
    const pulse = 0.72 + Math.sin(time * 12) * 0.22;
    ctx.save();
    ctx.strokeStyle = '#FB923C';
    ctx.globalAlpha = 0.35 * pulse;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.arc(0, 4.5, 16.8, Math.PI * 0.14, Math.PI * 0.86);
    ctx.stroke();

    ctx.strokeStyle = '#FEF08A';
    ctx.globalAlpha = 0.95 * pulse;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 4.5, 16.8, Math.PI * 0.14, Math.PI * 0.86);
    ctx.stroke();
    ctx.restore();
  }

  drawCanopy(ctx, 0, 0.5, 3.0, 3.8, '#FACC15', locked, hitFlash);
  if (elite && !locked) drawEliteCommandTrim(ctx, 16.5, 12, -12, time);
  if (muzzleFlash > 0 && !locked) {
    drawMuzzleFlash(ctx, 0, 16.2, muzzleFlash, '#FDE047', 6.0);
  }
}

// ---------------------------------------------------------------------------
// F. SPECIAL ANOMALIES & COMMAND CORVETTES (splitter, volatile, parasite, cryo_drone, commander, nexus_guard)
// ---------------------------------------------------------------------------

/** 25. Делитель (splitter) — composite twin-section ship with clearly visible glowing center cleavage seam */
function drawSplitterShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false, muzzleFlash = 0 } = opts;
  const p = resolvePalette(
    {
      hullDark: '#162825',
      hullMid: '#244A42',
      hullLight: '#387568',
      accent: '#4ADE80',
      glow: '#86EFAC',
      flameOuter: '#22C55E',
      flameCore: '#DCFCE7',
    },
    opts
  );

  // Layer 1: Twin independent thrusters (one per half-hull)
  drawThruster(ctx, -7.2, -12.5, 4.2, elite ? 12 : 8.5, p.flameOuter, p.flameCore, time, 0.2, locked);
  drawThruster(ctx, 7.2, -12.5, 4.2, elite ? 12 : 8.5, p.flameOuter, p.flameCore, time, 2.0, locked);

  // Layer 2 & 3: Two visibly separate armored half-ships clamped along a central glowing seam
  const splitGap = 1.6 + Math.sin(time * 5.5) * 0.45;
  for (const s of [-1, 1] as const) {
    ctx.fillStyle = p.hullDark;
    ctx.strokeStyle = p.outline;
    ctx.lineWidth = 1.35;
    poly(ctx, [
      [s * splitGap, 13.5],
      [s * (6.2 + splitGap), 11.2],
      [s * (13.4 + splitGap), 2.5],
      [s * (10.5 + splitGap), -10.5],
      [s * (5.2 + splitGap), -12.8],
      [s * splitGap, -11.2],
    ]);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = p.hullMid;
    poly(ctx, [
      [s * (splitGap + 1.0), 10.6],
      [s * (5.2 + splitGap), 8.5],
      [s * (9.2 + splitGap), 1.5],
      [s * (7.2 + splitGap), -9.2],
      [s * (splitGap + 1.0), -9.2],
    ]);
    ctx.fill();

    // Twin independent nose guns (1 per sub-ship)
    drawBarrel(ctx, s * (4.6 + splitGap), 10.5, 5.2, 1.7, p.accent, locked, hitFlash);
    drawCanopy(ctx, s * (4.4 + splitGap), 2.2, 1.8, 3.2, '#4ADE80', locked, hitFlash);
  }

  // Visible glowing central split-seam & clamp bars
  if (!locked) {
    ctx.fillStyle = '#4ADE80';
    ctx.fillRect(-1.1, -10.5, 2.2, 23.0);
    ctx.fillStyle = '#DCFCE7';
    ctx.fillRect(-0.5, -9.0, 1.0, 20.0);
    // Magnetic clamps bridging the seam
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(-3.4, -5.5, 6.8, 1.8);
    ctx.fillRect(-3.4, 4.8, 6.8, 1.8);
  }

  if (elite && !locked) drawEliteCommandTrim(ctx, 15.2, 13, -12, time);
  if (muzzleFlash > 0 && !locked) {
    drawMuzzleFlash(ctx, -(4.6 + splitGap), 16.0, muzzleFlash, '#4ADE80', 4.8);
    drawMuzzleFlash(ctx, 4.6 + splitGap, 16.0, muzzleFlash, '#4ADE80', 4.8);
  }
}

/** 26. Нестабильный (volatile) — plasma tanker carrying a massive exposed unstable crimson reactor sphere */
function drawVolatileShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false } = opts;
  const p = resolvePalette(
    {
      hullDark: '#261419',
      hullMid: '#422028',
      hullLight: '#6B3240',
      accent: '#F43F5E',
      glow: '#FB923C',
      flameOuter: '#F97316',
      flameCore: '#FEF08A',
    },
    opts
  );

  drawThruster(ctx, -8.2, -13.5, 4.8, elite ? 13 : 9.5, p.flameOuter, p.flameCore, time, 0.3, locked);
  drawThruster(ctx, 8.2, -13.5, 4.8, elite ? 13 : 9.5, p.flameOuter, p.flameCore, time, 1.8, locked);

  // Layer 2: Skeletal armored tanker containment frame cradling the core
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.45;
  mirrorPoly(ctx, [
    [0, 15.2],
    [6.5, 13.5],
    [14.2, 6.8],
    [14.8, -7.2],
    [10.8, -13.8],
    [5.2, -12.4],
    [0, -13.0],
  ]);
  ctx.fill();
  ctx.stroke();

  // Open reactor bay cutout
  ctx.fillStyle = '#090D16';
  ctx.beginPath();
  ctx.arc(0, 0.5, 8.8, 0, Math.PI * 2);
  ctx.fill();

  // Layer 4 & 5: Massive unstable pulsing crimson-orange reactor sphere
  const pulse = 0.78 + Math.sin(time * 14) * 0.22;
  if (!locked) {
    softGlow(ctx, 0, 0.5, 11.5 * pulse, '#F43F5E', 0.42);
    ctx.fillStyle = hitFlash ? '#FFFFFF' : '#E11D48';
    ctx.beginPath();
    ctx.arc(0, 0.5, 7.2 * (0.94 + pulse * 0.08), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FB923C';
    ctx.beginPath();
    ctx.arc(0, 0.5, 4.8 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(0, 0.5, 2.3 * pulse, 0, Math.PI * 2);
    ctx.fill();
  }

  // Containment cage ribs crossing over sphere + forward plasma prongs
  ctx.strokeStyle = locked ? '#334155' : '#94A3B8';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-9.2, -3.5);
  ctx.lineTo(9.2, -3.5);
  ctx.moveTo(-9.2, 4.5);
  ctx.lineTo(9.2, 4.5);
  ctx.stroke();

  drawBarrel(ctx, -5.0, 12.0, 4.8, 1.8, '#FB923C', locked, hitFlash);
  drawBarrel(ctx, 5.0, 12.0, 4.8, 1.8, '#FB923C', locked, hitFlash);
  if (elite && !locked) drawEliteCommandTrim(ctx, 15.0, 14, -12, time);
}

/** 27. Паразит (parasite) — fast cyber-parasite dart with serrated clamping mandibles & toxic-green venom core */
function drawParasiteShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false } = opts;
  const p = resolvePalette(
    {
      hullDark: '#16241B',
      hullMid: '#26422F',
      hullLight: '#3D6B4B',
      accent: '#4ADE80',
      glow: '#86EFAC',
      flameOuter: '#84CC16',
      flameCore: '#ECFCCB',
    },
    opts
  );

  drawThruster(ctx, -3.5, -11.0, 3.2, elite ? 11 : 7.5, p.flameOuter, p.flameCore, time, 0.2, locked);
  drawThruster(ctx, 3.5, -11.0, 3.2, elite ? 11 : 7.5, p.flameOuter, p.flameCore, time, 1.5, locked);

  // Layer 5: Animated serrated clamping mandibles at the prow
  const pinch = Math.sin(time * 9) * 1.4;
  for (const s of [-1, 1] as const) {
    ctx.fillStyle = locked ? '#334155' : '#94A3B8';
    ctx.strokeStyle = p.outline;
    ctx.lineWidth = 1.0;
    poly(ctx, [
      [s * 4.2, 6.0],
      [s * (9.2 + pinch * 0.4), 10.2],
      [s * (4.5 - pinch * 0.5), 16.5],
      [s * (2.6 - pinch * 0.3), 14.5],
      [s * 5.8, 9.8],
      [s * 2.2, 7.0],
    ]);
    ctx.fill();
    ctx.stroke();
  }

  // Layer 2 & 3: Insectoid cyber-dart chassis with twin swept carapace wings
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.35;
  mirrorPoly(ctx, [
    [0, 9.2],
    [5.8, 6.2],
    [12.2, -1.8],
    [10.2, -9.2],
    [5.0, -11.5],
    [0, -10.2],
  ]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.hullMid;
  mirrorPoly(ctx, [
    [0, 7.6],
    [4.6, 4.4],
    [6.4, -8.5],
    [0, -8.8],
  ]);
  ctx.fill();

  // Layer 4: Pulsing toxic-emerald venom core
  if (!locked) softGlow(ctx, 0, -1.2, 6.2, '#4ADE80', 0.38);
  drawCanopy(ctx, 0, -1.2, 2.8, 4.5, '#4ADE80', locked, hitFlash);
  if (elite && !locked) drawEliteCommandTrim(ctx, 12.5, 12, -10, time);
}

/** 28. Крио-дрон (cryo_drone) — cryo-cutter with 2 visible ice-blue liquid nitrogen cylinders & forward frost sprayer */
function drawCryoDroneShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false } = opts;
  const p = resolvePalette(
    {
      hullDark: '#132436',
      hullMid: '#203E5E',
      hullLight: '#35689C',
      accent: '#38BDF8',
      glow: '#BAE6FD',
      flameOuter: '#38BDF8',
      flameCore: '#F0F9FF',
    },
    opts
  );

  drawThruster(ctx, -5.2, -12.8, 4.0, elite ? 12 : 8.5, p.flameOuter, p.flameCore, time, 0.3, locked);
  drawThruster(ctx, 5.2, -12.8, 4.0, elite ? 12 : 8.5, p.flameOuter, p.flameCore, time, 2.1, locked);

  // Layer 2: Central cryo-cutter frame
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.4;
  mirrorPoly(ctx, [
    [0, 12.2],
    [6.5, 10.5],
    [13.4, 4.5],
    [13.4, -8.5],
    [7.2, -13.0],
    [0, -12.2],
  ]);
  ctx.fill();
  ctx.stroke();

  // Layer 3 & 5a: Two prominent translucent sky-blue liquid nitrogen cylinders on the flanks
  for (const s of [-1, 1] as const) {
    const cx = s * 9.2;
    ctx.fillStyle = locked ? '#334155' : '#0284C7';
    ctx.strokeStyle = locked ? '#1E293B' : '#BAE6FD';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(cx - 3.2, -8.5, 6.4, 15.5, 3);
    ctx.fill();
    ctx.stroke();

    if (!locked) {
      // Specular glass highlight + metal strapping rings
      ctx.fillStyle = 'rgba(224, 242, 254, 0.65)';
      ctx.fillRect(cx - 1.8, -6.5, 1.3, 11.5);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(cx - 3.3, -3.5, 6.6, 1.6);
      ctx.fillRect(cx - 3.3, 2.5, 6.6, 1.6);
    }
  }

  // Layer 5b: Wide forward cryo-sprayer nozzle + mist glow
  ctx.fillStyle = p.hullLight;
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.1;
  poly(ctx, [
    [-4.8, 10.5],
    [4.8, 10.5],
    [6.8, 16.0],
    [-6.8, 16.0],
  ]);
  ctx.fill();
  ctx.stroke();
  if (!locked) {
    softGlow(ctx, 0, 16.8, 7.2, '#7DD3FC', 0.34);
  }

  // Layer 4: Cockpit canopy
  drawCanopy(ctx, 0, -1.5, 2.6, 4.4, '#38BDF8', locked, hitFlash);
  if (elite && !locked) drawEliteCommandTrim(ctx, 14.2, 13, -12, time);
}

/** 29. Элитный командир (commander) — flagship command corvette with golden command trim, dual wing twin turrets & energy wingtips */
function drawCommanderShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false, muzzleFlash = 0 } = opts;
  const p = resolvePalette(
    {
      hullDark: '#231926',
      hullMid: '#3C273F',
      hullLight: '#633E68',
      accent: '#FBBF24',
      glow: '#FDE047',
      flameOuter: '#F59E0B',
      flameCore: '#FFFBEB',
    },
    opts
  );

  // Layer 1: Triple golden-amber command thrusters
  const flameLen = elite ? 15 : 11.5;
  drawThruster(ctx, -8.5, -15.5, 4.8, flameLen * 0.9, p.flameOuter, p.flameCore, time, 0.2, locked);
  drawThruster(ctx, 0, -16.5, 6.4, flameLen * 1.1, p.flameOuter, p.flameCore, time, 1.4, locked);
  drawThruster(ctx, 8.5, -15.5, 4.8, flameLen * 0.9, p.flameOuter, p.flameCore, time, 2.6, locked);

  // Layer 5: Dual wing-mounted twin command turrets
  for (const s of [-1, 1] as const) {
    drawBarrel(ctx, s * 10.2, 8.2, 8.5, 2.1, p.accent, locked, hitFlash);
    drawBarrel(ctx, s * 13.4, 7.2, 7.5, 1.9, p.accent, locked, hitFlash);
  }

  // Layer 2: Prestigious swept flagship corvette hull
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = locked ? '#334155' : '#FBBF24';
  ctx.lineWidth = 1.45;
  mirrorPoly(ctx, [
    [0, 18.2],
    [5.8, 12.2],
    [10.2, 10.5],
    [18.8, 3.2],
    [17.2, -9.8],
    [11.2, -15.6],
    [0, -16.2],
  ]);
  ctx.fill();
  ctx.stroke();

  // Layer 3: Command armor deck + golden chevron markings + energy wingtips
  ctx.fillStyle = p.hullMid;
  mirrorPoly(ctx, [
    [0, 15.2],
    [6.8, 8.2],
    [12.4, 1.5],
    [9.8, -12.0],
    [0, -13.0],
  ]);
  ctx.fill();

  if (!locked) {
    // Golden command chevron stripes
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-7.2, -4.5);
    ctx.lineTo(0, 1.8);
    ctx.lineTo(7.2, -4.5);
    ctx.stroke();

    // Glowing energy wingtip blades
    ctx.fillStyle = '#FDE047';
    ctx.globalAlpha = 0.75;
    for (const s of [-1, 1] as const) {
      poly(ctx, [
        [s * 18.6, 3.2],
        [s * 22.8, -2.5],
        [s * 17.5, -8.5],
      ]);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Layer 4: Armored command bridge + crimson-gold core
  drawCanopy(ctx, 0, 6.2, 2.8, 4.6, '#FB7185', locked, hitFlash);
  if (!locked) softGlow(ctx, 0, -6.5, 6.2, '#FBBF24', 0.36);
  if (elite && !locked) drawEliteCommandTrim(ctx, 19.5, 16, -15, time);
  if (muzzleFlash > 0 && !locked) {
    drawMuzzleFlash(ctx, -11.5, 16.5, muzzleFlash, '#FDE047', 6.5);
    drawMuzzleFlash(ctx, 11.5, 16.5, muzzleFlash, '#FDE047', 6.5);
  }
}

/** 30. Страж Нексуса (nexus_guard) — heavy two-layer praetorian gunship with outer phase-shield arcs & twin heavy rail-blasters */
function drawNexusGuardShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false, muzzleFlash = 0 } = opts;
  const p = resolvePalette(
    {
      hullDark: '#1E1B29',
      hullMid: '#36304A',
      hullLight: '#5C527D',
      accent: '#FACC15',
      glow: '#38BDF8',
      flameOuter: '#F59E0B',
      flameCore: '#FEF9C3',
    },
    opts
  );

  drawThruster(ctx, -9.8, -16.0, 5.2, elite ? 14.5 : 10.5, p.flameOuter, p.flameCore, time, 0.3, locked);
  drawThruster(ctx, 0, -16.8, 6.2, elite ? 15.5 : 11.5, '#38BDF8', '#E0F2FE', time, 1.5, locked);
  drawThruster(ctx, 9.8, -16.0, 5.2, elite ? 14.5 : 10.5, p.flameOuter, p.flameCore, time, 2.6, locked);

  // Layer 5: Twin heavy rail-blasters
  drawBarrel(ctx, -11.5, 7.5, 10.8, 2.8, '#FACC15', locked, hitFlash);
  drawBarrel(ctx, 11.5, 7.5, 10.8, 2.8, '#FACC15', locked, hitFlash);

  // Layer 2 & 3: Heavy praetorian gunship with layered gold-trimmed plates
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = locked ? '#334155' : '#FACC15';
  ctx.lineWidth = 1.5;
  mirrorPoly(ctx, [
    [0, 17.5],
    [8.2, 13.8],
    [16.8, 7.2],
    [17.8, -7.8],
    [13.0, -16.0],
    [0, -16.6],
  ]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.hullMid;
  mirrorPoly(ctx, [
    [0, 14.2],
    [7.0, 10.0],
    [12.4, 3.8],
    [11.8, -10.8],
    [0, -13.2],
  ]);
  ctx.fill();

  // Layer 4: Radiant golden praetorian core
  if (!locked) {
    softGlow(ctx, 0, 1.5, 8.8, '#FACC15', 0.38);
    // Outer hovering phase-shield arcs
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2.0;
    ctx.globalAlpha = 0.78 + Math.sin(time * 7) * 0.18;
    ctx.beginPath();
    ctx.arc(0, 1.5, 19.6, -Math.PI * 0.22, Math.PI * 0.22);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 1.5, 19.6, Math.PI * 0.78, Math.PI * 1.22);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  drawCanopy(ctx, 0, 1.5, 3.4, 4.8, '#FDE047', locked, hitFlash);

  if (elite && !locked) drawEliteCommandTrim(ctx, 18.2, 16, -15, time);
  if (muzzleFlash > 0 && !locked) {
    drawMuzzleFlash(ctx, -11.5, 18.8, muzzleFlash, '#FDE047', 7.0);
    drawMuzzleFlash(ctx, 11.5, 18.8, muzzleFlash, '#FDE047', 7.0);
  }
}

// ---------------------------------------------------------------------------
// G. ACT III & ACT IV SPECIALIZED SHIPS (10 Endgame Enemy Ships)
// ---------------------------------------------------------------------------

/** 31. quantum_wraith — triple split-chevron cyber-wraith fighter with dual phase lances */
function drawQuantumWraithShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false, muzzleFlash = 0 } = opts;
  const p = resolvePalette(
    {
      hullDark: '#121E33',
      hullMid: '#1F3659',
      hullLight: '#355D94',
      accent: '#38BDF8',
      glow: '#7DD3FC',
      flameOuter: '#06B6D4',
      flameCore: '#FFFFFF',
    },
    opts
  );

  drawThruster(ctx, -4.5, -13.0, 3.6, elite ? 13 : 9.5, p.flameOuter, p.flameCore, time, 0.3, locked);
  drawThruster(ctx, 4.5, -13.0, 3.6, elite ? 13 : 9.5, p.flameOuter, p.flameCore, time, 2.0, locked);
  drawBarrel(ctx, -6.8, 7.5, 8.2, 1.7, '#38BDF8', locked, hitFlash);
  drawBarrel(ctx, 6.8, 7.5, 8.2, 1.7, '#38BDF8', locked, hitFlash);

  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = locked ? '#334155' : '#38BDF8';
  ctx.lineWidth = 1.3;
  mirrorPoly(ctx, [
    [0, 16.5],
    [4.8, 9.2],
    [15.6, 5.2],
    [11.8, -1.2],
    [14.2, -9.0],
    [6.2, -13.2],
    [0, -9.8],
  ]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.hullMid;
  mirrorPoly(ctx, [
    [0, 13.8],
    [4.4, 6.4],
    [8.2, -8.5],
    [0, -7.2],
  ]);
  ctx.fill();

  if (!locked) softGlow(ctx, 0, 1.5, 7.0, '#38BDF8', 0.35);
  drawCanopy(ctx, 0, 2.8, 2.0, 4.6, '#7DD3FC', locked, hitFlash);
  if (elite && !locked) drawEliteCommandTrim(ctx, 15.8, 15, -12, time);
  if (muzzleFlash > 0 && !locked) {
    drawMuzzleFlash(ctx, -6.8, 16.2, muzzleFlash, '#38BDF8', 5.2);
    drawMuzzleFlash(ctx, 6.8, 16.2, muzzleFlash, '#38BDF8', 5.2);
  }
}

/** 32. void_weaver — dark-void cruiser with 4 curved energy-loom arms & singularity core */
function drawVoidWeaverShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false, muzzleFlash = 0 } = opts;
  const p = resolvePalette(
    {
      hullDark: '#1A102B',
      hullMid: '#311D52',
      hullLight: '#55328C',
      accent: '#A855F7',
      glow: '#E879F9',
      flameOuter: '#9333EA',
      flameCore: '#F5D0FE',
    },
    opts
  );

  drawThruster(ctx, -7.0, -13.5, 4.2, elite ? 13 : 9.2, p.flameOuter, p.flameCore, time, 0.2, locked);
  drawThruster(ctx, 7.0, -13.5, 4.2, elite ? 13 : 9.2, p.flameOuter, p.flameCore, time, 2.1, locked);

  // 4 curved void-loom emitter arms
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = locked ? '#334155' : '#C084FC';
  ctx.lineWidth = 1.3;
  mirrorPoly(ctx, [
    [0, 11.5],
    [6.5, 14.8],
    [15.8, 9.2],
    [12.4, 2.0],
    [15.5, -6.8],
    [9.8, -13.8],
    [0, -12.0],
  ]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.hullMid;
  mirrorPoly(ctx, [
    [0, 9.2],
    [8.2, 5.2],
    [8.8, -9.2],
    [0, -9.8],
  ]);
  ctx.fill();

  drawBarrel(ctx, -7.2, 11.2, 5.5, 1.8, '#E879F9', locked, hitFlash);
  drawBarrel(ctx, 7.2, 11.2, 5.5, 1.8, '#E879F9', locked, hitFlash);

  // Void singularity core
  if (!locked) {
    softGlow(ctx, 0, 0, 8.2, '#A855F7', 0.42);
    ctx.fillStyle = '#090218';
    ctx.strokeStyle = '#E879F9';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  if (elite && !locked) drawEliteCommandTrim(ctx, 16.0, 14, -12, time);
  if (muzzleFlash > 0 && !locked) {
    drawMuzzleFlash(ctx, -7.2, 17.2, muzzleFlash, '#E879F9', 5.2);
    drawMuzzleFlash(ctx, 7.2, 17.2, muzzleFlash, '#E879F9', 5.2);
  }
}

/** 33. null_paladin — heavy dark-crimson & silver crusader gunship with twin forward shield tower plates & autocannons */
function drawNullPaladinShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false, muzzleFlash = 0 } = opts;
  const p = resolvePalette(
    {
      hullDark: '#26141F',
      hullMid: '#452238',
      hullLight: '#CBD5E1',
      accent: '#F43F5E',
      glow: '#FB7185',
      flameOuter: '#F43F5E',
      flameCore: '#FFE4E6',
    },
    opts
  );

  drawThruster(ctx, -8.5, -14.8, 5.0, elite ? 13.5 : 10, p.flameOuter, p.flameCore, time, 0.3, locked);
  drawThruster(ctx, 8.5, -14.8, 5.0, elite ? 13.5 : 10, p.flameOuter, p.flameCore, time, 2.2, locked);

  drawBarrel(ctx, -4.2, 10.2, 7.8, 2.2, '#FB7185', locked, hitFlash);
  drawBarrel(ctx, 4.2, 10.2, 7.8, 2.2, '#FB7185', locked, hitFlash);

  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.5;
  mirrorPoly(ctx, [
    [0, 13.5],
    [12.2, 14.2],
    [16.8, 6.2],
    [15.4, -10.2],
    [10.8, -15.2],
    [0, -14.4],
  ]);
  ctx.fill();
  ctx.stroke();

  // Forward silver-steel tower shield plates
  for (const s of [-1, 1] as const) {
    ctx.fillStyle = p.hullLight;
    ctx.strokeStyle = p.outline;
    ctx.lineWidth = 1.1;
    poly(ctx, [
      [s * 6.8, 14.8],
      [s * 14.8, 10.8],
      [s * 14.0, 2.5],
      [s * 7.2, 5.2],
    ]);
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = p.hullMid;
  ctx.fillRect(-6.8, -10.5, 13.6, 20.0);
  drawCanopy(ctx, 0, 0.5, 3.2, 4.2, '#FB7185', locked, hitFlash);
  if (elite && !locked) drawEliteCommandTrim(ctx, 17.0, 14, -14, time);
  if (muzzleFlash > 0 && !locked) {
    drawMuzzleFlash(ctx, -4.2, 18.5, muzzleFlash, '#FB7185', 5.8);
    drawMuzzleFlash(ctx, 4.2, 18.5, muzzleFlash, '#FB7185', 5.8);
  }
}

/** 34. rift_colossus — hulking multi-deck rift siege cruiser with glowing magenta rift vents & quad forward plasma cannons */
function drawRiftColossusShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false, muzzleFlash = 0 } = opts;
  const p = resolvePalette(
    {
      hullDark: '#1E1529',
      hullMid: '#36244A',
      hullLight: '#593C7A',
      accent: '#E879F9',
      glow: '#F472B6',
      flameOuter: '#D946EF',
      flameCore: '#FDF4FF',
    },
    opts
  );

  drawThruster(ctx, -11.5, -17.0, 5.6, elite ? 15 : 11, p.flameOuter, p.flameCore, time, 0.2, locked);
  drawThruster(ctx, 0, -17.8, 7.4, elite ? 16.5 : 12.5, p.flameOuter, p.flameCore, time, 1.4, locked);
  drawThruster(ctx, 11.5, -17.0, 5.6, elite ? 15 : 11, p.flameOuter, p.flameCore, time, 2.5, locked);

  // Quad forward heavy cannons
  for (const bx of [-14.2, -9.8, 9.8, 14.2]) {
    drawBarrel(ctx, bx, 8.8, 9.5, 2.3, '#E879F9', locked, hitFlash);
  }

  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.6;
  mirrorPoly(ctx, [
    [0, 18.5],
    [11.5, 14.5],
    [19.2, 7.2],
    [18.8, -10.5],
    [14.2, -17.2],
    [0, -17.6],
  ]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.hullMid;
  mirrorPoly(ctx, [
    [0, 15.0],
    [9.2, 10.5],
    [14.5, 3.8],
    [13.6, -11.5],
    [0, -14.2],
  ]);
  ctx.fill();

  if (!locked) {
    // Glowing magenta rift fissure vents along armored hull
    ctx.fillStyle = '#E879F9';
    ctx.fillRect(-11.2, -6.5, 2.4, 10.5);
    ctx.fillRect(8.8, -6.5, 2.4, 10.5);
    softGlow(ctx, 0, 1.5, 9.2, '#E879F9', 0.36);
  }
  drawCanopy(ctx, 0, 1.5, 3.8, 5.2, '#F472B6', locked, hitFlash);
  if (elite && !locked) drawEliteCommandTrim(ctx, 19.6, 16, -15, time);
  if (muzzleFlash > 0 && !locked) {
    drawMuzzleFlash(ctx, -12.0, 18.6, muzzleFlash, '#E879F9', 6.8);
    drawMuzzleFlash(ctx, 12.0, 18.6, muzzleFlash, '#E879F9', 6.8);
  }
}

/** 35. chrono_archon — command chronoship with dual counter-rotating golden-indigo temporal rings & twin chronobeam barrels */
function drawChronoArchonShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false, muzzleFlash = 0 } = opts;
  const p = resolvePalette(
    {
      hullDark: '#1A1C38',
      hullMid: '#2E3366',
      hullLight: '#525CB3',
      accent: '#FACC15',
      glow: '#818CF8',
      flameOuter: '#6366F1',
      flameCore: '#FEF08A',
    },
    opts
  );

  drawThruster(ctx, -6.2, -14.5, 4.6, elite ? 14 : 10, p.flameOuter, p.flameCore, time, 0.2, locked);
  drawThruster(ctx, 6.2, -14.5, 4.6, elite ? 14 : 10, p.flameOuter, p.flameCore, time, 2.1, locked);

  drawBarrel(ctx, -5.8, 9.5, 9.2, 2.1, '#FACC15', locked, hitFlash);
  drawBarrel(ctx, 5.8, 9.5, 9.2, 2.1, '#FACC15', locked, hitFlash);

  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = locked ? '#334155' : '#FACC15';
  ctx.lineWidth = 1.4;
  mirrorPoly(ctx, [
    [0, 17.5],
    [6.5, 11.2],
    [16.2, 2.8],
    [14.2, -9.2],
    [8.6, -14.8],
    [0, -13.6],
  ]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.hullMid;
  mirrorPoly(ctx, [
    [0, 14.0],
    [5.6, 7.5],
    [9.8, -10.5],
    [0, -11.2],
  ]);
  ctx.fill();

  if (!locked) {
    // Counter-rotating golden & indigo temporal rings
    ctx.save();
    ctx.rotate(time * 2.2);
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, 10.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.rotate(-time * 3.1);
    ctx.strokeStyle = '#818CF8';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, 6.8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
  drawCanopy(ctx, 0, 0, 3.0, 3.0, '#FEF08A', locked, hitFlash);
  if (elite && !locked) drawEliteCommandTrim(ctx, 16.5, 16, -14, time);
  if (muzzleFlash > 0 && !locked) {
    drawMuzzleFlash(ctx, -5.8, 19.2, muzzleFlash, '#FDE047', 6.0);
    drawMuzzleFlash(ctx, 5.8, 19.2, muzzleFlash, '#FDE047', 6.0);
  }
}

/** 36. astral_lancer — hyper-sleek jousting starfighter with elongated glowing astral energy lance */
function drawAstralLancerShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false, afterburnerBoost = false } = opts;
  const p = resolvePalette(
    {
      hullDark: '#152238',
      hullMid: '#243C63',
      hullLight: '#3D65A6',
      accent: '#38BDF8',
      glow: '#FDE047',
      flameOuter: '#38BDF8',
      flameCore: '#FFFFFF',
    },
    opts
  );

  const boost = afterburnerBoost ? 9 : 0;
  drawThruster(ctx, -5.2, -14.0, 4.0, (elite ? 14 : 10) + boost, p.flameOuter, p.flameCore, time, 0.2, locked);
  drawThruster(ctx, 5.2, -14.0, 4.0, (elite ? 14 : 10) + boost, p.flameOuter, p.flameCore, time, 1.9, locked);

  // Layer 5: Elongated glowing astral jousting energy lance at the prow
  ctx.fillStyle = locked ? '#475569' : hitFlash ? '#FFFFFF' : '#38BDF8';
  ctx.strokeStyle = locked ? '#1E293B' : '#FEF08A';
  ctx.lineWidth = 1.1;
  poly(ctx, [
    [0, 22.8],
    [3.2, 10.5],
    [-3.2, 10.5],
  ]);
  ctx.fill();
  ctx.stroke();

  // Layer 2: Swept needle-wing interceptor hull
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = p.outline;
  ctx.lineWidth = 1.4;
  mirrorPoly(ctx, [
    [0, 14.2],
    [4.4, 8.2],
    [15.2, -2.5],
    [13.4, -11.5],
    [6.4, -14.5],
    [0, -11.2],
  ]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.hullMid;
  mirrorPoly(ctx, [
    [0, 11.8],
    [4.0, 5.2],
    [7.8, -10.0],
    [0, -8.8],
  ]);
  ctx.fill();

  drawCanopy(ctx, 0, 2.5, 2.0, 4.6, '#FDE047', locked, hitFlash);
  if (elite && !locked) drawEliteCommandTrim(ctx, 15.5, 16, -13, time);
}

/** 37. singularity_orb — armored gyro-containment vessel with 4 curved dark-metal vanes around a black accretion core */
function drawSingularityOrbShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false } = opts;
  const p = resolvePalette(
    {
      hullDark: '#161224',
      hullMid: '#2B2245',
      hullLight: '#4D3C7A',
      accent: '#A855F7',
      glow: '#FDE047',
      flameOuter: '#A855F7',
      flameCore: '#FEF08A',
    },
    opts
  );

  drawThruster(ctx, -6.5, -13.5, 4.2, elite ? 12 : 8.5, p.flameOuter, p.flameCore, time, 0.4, locked);
  drawThruster(ctx, 6.5, -13.5, 4.2, elite ? 12 : 8.5, p.flameOuter, p.flameCore, time, 2.0, locked);

  // 4 armored gyro containment arcs orbiting core
  ctx.save();
  ctx.rotate(time * 1.4);
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = locked ? '#334155' : '#C084FC';
  ctx.lineWidth = 1.3;
  for (let k = 0; k < 4; k++) {
    ctx.save();
    ctx.rotate((Math.PI / 2) * k);
    poly(ctx, [
      [-4.2, 9.2],
      [4.2, 9.2],
      [6.4, 14.2],
      [-6.4, 14.2],
    ]);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // Forward twin gravity-beam projectors
  drawBarrel(ctx, -8.5, 7.2, 7.0, 2.0, '#A855F7', locked, hitFlash);
  drawBarrel(ctx, 8.5, 7.2, 7.0, 2.0, '#A855F7', locked, hitFlash);

  // Pitch-black singularity core + golden accretion ring
  if (!locked) {
    softGlow(ctx, 0, 0, 9.5, '#A855F7', 0.42);
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.ellipse(0, 0, 8.8, 3.6, 0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = hitFlash ? '#FFFFFF' : '#05020A';
  ctx.strokeStyle = locked ? '#475569' : '#E879F9';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 5.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (elite && !locked) drawEliteCommandTrim(ctx, 15.0, 14, -13, time);
}

/** 38. entropy_sentinel — heavy obsidian sentinel cruiser with entropy-amber mirror shields & serrated wingblades */
function drawEntropySentinelShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false, reflectActive = false, muzzleFlash = 0 } = opts;
  const p = resolvePalette(
    {
      hullDark: '#1E151B',
      hullMid: '#3B232E',
      hullLight: '#693B4E',
      accent: '#F59E0B',
      glow: '#FB7185',
      flameOuter: '#F43F5E',
      flameCore: '#FEF08A',
    },
    opts
  );

  drawThruster(ctx, -9.0, -15.0, 5.0, elite ? 14 : 10, p.flameOuter, p.flameCore, time, 0.3, locked);
  drawThruster(ctx, 9.0, -15.0, 5.0, elite ? 14 : 10, p.flameOuter, p.flameCore, time, 2.1, locked);

  drawBarrel(ctx, -6.5, 9.8, 8.2, 2.2, '#F59E0B', locked, hitFlash);
  drawBarrel(ctx, 6.5, 9.8, 8.2, 2.2, '#F59E0B', locked, hitFlash);

  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = locked ? '#334155' : '#F59E0B';
  ctx.lineWidth = 1.45;
  mirrorPoly(ctx, [
    [0, 16.0],
    [8.2, 12.2],
    [18.0, 6.5],
    [15.4, -2.0],
    [17.2, -10.2],
    [10.8, -15.4],
    [0, -14.2],
  ]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.hullMid;
  mirrorPoly(ctx, [
    [0, 13.0],
    [7.2, 8.5],
    [11.4, -10.0],
    [0, -11.5],
  ]);
  ctx.fill();

  if (reflectActive && !locked) {
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 4.0, 18.2, Math.PI * 0.12, Math.PI * 0.88);
    ctx.stroke();
  }

  drawCanopy(ctx, 0, 2.0, 3.2, 4.4, '#F59E0B', locked, hitFlash);
  if (elite && !locked) drawEliteCommandTrim(ctx, 18.2, 15, -14, time);
  if (muzzleFlash > 0 && !locked) {
    drawMuzzleFlash(ctx, -6.5, 18.4, muzzleFlash, '#F59E0B', 6.2);
    drawMuzzleFlash(ctx, 6.5, 18.4, muzzleFlash, '#F59E0B', 6.2);
  }
}

/** 39. abyssal_leecher — winged abyssal siphon dreadnought with curved scarlet rib wings & triple drain fangs */
function drawAbyssalLeecherShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false } = opts;
  const p = resolvePalette(
    {
      hullDark: '#260E18',
      hullMid: '#4A182B',
      hullLight: '#802849',
      accent: '#FB7185',
      glow: '#F43F5E',
      flameOuter: '#E11D48',
      flameCore: '#FFE4E6',
    },
    opts
  );

  drawThruster(ctx, -7.8, -14.5, 4.8, elite ? 14 : 10, p.flameOuter, p.flameCore, time, 0.2, locked);
  drawThruster(ctx, 7.8, -14.5, 4.8, elite ? 14 : 10, p.flameOuter, p.flameCore, time, 1.9, locked);

  // Triple forward siphon drain fangs
  for (const fx of [-8.8, 0, 8.8]) {
    drawBarrel(ctx, fx, 9.5, fx === 0 ? 8.5 : 7.0, 2.1, '#FB7185', locked, hitFlash);
  }

  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = locked ? '#334155' : '#FB7185';
  ctx.lineWidth = 1.45;
  mirrorPoly(ctx, [
    [0, 14.5],
    [8.2, 11.8],
    [17.8, 7.5],
    [15.4, -3.5],
    [16.5, -11.5],
    [9.8, -15.0],
    [0, -13.0],
  ]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.hullMid;
  mirrorPoly(ctx, [
    [0, 11.5],
    [7.2, 7.2],
    [10.2, -10.5],
    [0, -10.2],
  ]);
  ctx.fill();

  if (!locked) softGlow(ctx, 0, 0.5, 8.5, '#F43F5E', 0.42);
  drawCanopy(ctx, 0, 0.5, 3.6, 5.0, '#FB7185', locked, hitFlash);
  if (elite && !locked) drawEliteCommandTrim(ctx, 18.0, 15, -14, time);
}

/** 40. cosmic_juggernaut — apex golden-crimson star dreadnought with tri-pronged prow, oversized twin plasma batteries & 3 golden engines */
function drawCosmicJuggernautShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, elite = false, locked = false, hitFlash = false, muzzleFlash = 0 } = opts;
  const p = resolvePalette(
    {
      hullDark: '#261421',
      hullMid: '#47223B',
      hullLight: '#7A3A65',
      accent: '#FDE047',
      glow: '#FB923C',
      flameOuter: '#F59E0B',
      flameCore: '#FFFFFF',
    },
    opts
  );

  // 3 blazing golden-orange star dreadnought engines
  const flameLen = elite ? 16.5 : 13.0;
  drawThruster(ctx, -11.5, -17.5, 6.0, flameLen * 0.92, p.flameOuter, p.flameCore, time, 0.1, locked);
  drawThruster(ctx, 0, -18.5, 8.2, flameLen * 1.15, '#F43F5E', '#FFFFFF', time, 1.3, locked);
  drawThruster(ctx, 11.5, -17.5, 6.0, flameLen * 0.92, p.flameOuter, p.flameCore, time, 2.4, locked);

  // Oversized twin heavy plasma batteries on reinforced sponsons
  for (const s of [-1, 1] as const) {
    ctx.fillStyle = p.hullDark;
    ctx.strokeStyle = locked ? '#334155' : '#FACC15';
    ctx.lineWidth = 1.25;
    ctx.fillRect(s > 0 ? 13.0 : -21.5, -6.5, 8.5, 16.0);
    ctx.strokeRect(s > 0 ? 13.0 : -21.5, -6.5, 8.5, 16.0);
    drawBarrel(ctx, s * 15.2, 8.5, 11.0, 2.7, '#FDE047', locked, hitFlash);
    drawBarrel(ctx, s * 19.0, 8.5, 11.0, 2.7, '#FDE047', locked, hitFlash);
  }

  // Tri-pronged armored star dreadnought hull
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = locked ? '#334155' : '#FACC15';
  ctx.lineWidth = 1.65;
  mirrorPoly(ctx, [
    [0, 21.0],
    [5.2, 16.5],
    [9.8, 17.8],
    [15.2, 10.2],
    [16.0, -9.5],
    [13.4, -17.8],
    [0, -18.4],
  ]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.hullMid;
  mirrorPoly(ctx, [
    [0, 17.2],
    [8.2, 12.2],
    [12.2, 5.2],
    [11.8, -12.5],
    [0, -15.2],
  ]);
  ctx.fill();

  if (!locked) {
    softGlow(ctx, 0, -2.5, 9.5, '#FDE047', 0.38);
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(-9.2, -10.2, 2.2, 13.0);
    ctx.fillRect(7.0, -10.2, 2.2, 13.0);
  }
  drawCanopy(ctx, 0, 4.2, 4.2, 3.2, '#FDE047', locked, hitFlash);

  if (elite && !locked) drawEliteCommandTrim(ctx, 21.5, 18, -16, time);
  if (muzzleFlash > 0 && !locked) {
    drawMuzzleFlash(ctx, -17.1, 20.0, muzzleFlash, '#FDE047', 8.5);
    drawMuzzleFlash(ctx, 17.1, 20.0, muzzleFlash, '#FDE047', 8.5);
  }
}

/** Base Defense Siege Boss Dreadnought (base_siege_boss) */
function drawBaseSiegeBossShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions) {
  const { time, locked = false, hitFlash = false, muzzleFlash = 0, shieldActive = false } = opts;
  const p = resolvePalette(
    {
      hullDark: '#260A15',
      hullMid: '#4C0D26',
      hullLight: '#881337',
      accent: '#F43F5E',
      glow: '#FDE047',
      flameOuter: '#F43F5E',
      flameCore: '#FEF08A',
    },
    opts
  );

  // 4 heavy siege engines
  drawThruster(ctx, -14.0, -18.5, 5.8, 15.0, p.flameOuter, p.flameCore, time, 0.1, locked);
  drawThruster(ctx, -5.8, -19.5, 6.6, 16.5, '#F97316', '#FFFFFF', time, 1.0, locked);
  drawThruster(ctx, 5.8, -19.5, 6.6, 16.5, '#F97316', '#FFFFFF', time, 2.0, locked);
  drawThruster(ctx, 14.0, -18.5, 5.8, 15.0, p.flameOuter, p.flameCore, time, 3.0, locked);

  // Quad forward siege batteries
  for (const bx of [-16.5, -12.5, 12.5, 16.5]) {
    drawBarrel(ctx, bx, 8.2, 11.2, 2.6, '#FDE047', locked, hitFlash);
  }

  // Massive multi-layered flagship silhouette
  ctx.fillStyle = p.hullDark;
  ctx.strokeStyle = locked ? '#334155' : '#FB7185';
  ctx.lineWidth = 1.8;
  mirrorPoly(ctx, [
    [0, 22.8],
    [8.8, 17.5],
    [16.8, 12.5],
    [22.5, 2.5],
    [20.2, -12.5],
    [15.8, -19.0],
    [0, -20.0],
  ]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.hullMid;
  mirrorPoly(ctx, [
    [0, 18.8],
    [10.2, 12.2],
    [16.5, 2.0],
    [14.2, -13.2],
    [0, -15.8],
  ]);
  ctx.fill();

  ctx.fillStyle = p.hullLight;
  mirrorPoly(ctx, [
    [0, 12.5],
    [7.8, 6.0],
    [8.2, -10.5],
    [0, -12.0],
  ]);
  ctx.fill();

  // Rotating reactor core
  if (!locked) {
    softGlow(ctx, 0, -1.0, 10.5, '#F43F5E', 0.45);
    ctx.save();
    ctx.translate(0, -1.0);
    ctx.rotate(time * 2.6);
    ctx.fillStyle = '#FDE047';
    poly(ctx, [
      [0, 6.2],
      [6.2, 0],
      [0, -6.2],
      [-6.2, 0],
    ]);
    ctx.fill();
    ctx.restore();

    if (shieldActive) {
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 3.0, 24.5, Math.PI * 0.14, Math.PI * 0.86);
      ctx.stroke();
    }
  }
  drawCanopy(ctx, 0, 9.8, 4.4, 2.8, '#FEF08A', locked, hitFlash);
  if (muzzleFlash > 0 && !locked) {
    drawMuzzleFlash(ctx, -14.5, 19.8, muzzleFlash, '#FDE047', 8.5);
    drawMuzzleFlash(ctx, 14.5, 19.8, muzzleFlash, '#FDE047', 8.5);
  }
}

// ---------------------------------------------------------------------------
// Unified Main Entry Point — Used across Campaign, Base Defense, Archive & Briefing
// ---------------------------------------------------------------------------

export function drawEnemyShip(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions): void {
  ctx.save();

  // Apply subtle banking tilt during lane shifts & recoil kickback when firing
  if (opts.bankAngle && Math.abs(opts.bankAngle) > 0.004) {
    ctx.rotate(opts.bankAngle);
  }
  if (opts.recoilOffset && Math.abs(opts.recoilOffset) > 0.05) {
    ctx.translate(0, -Math.abs(opts.recoilOffset));
  }

  switch (opts.type) {
    case 'scout':
      drawScoutShip(ctx, opts);
      break;
    case 'shieldbearer':
      drawShieldbearerShip(ctx, opts);
      break;
    case 'sapper':
      drawSapperShip(ctx, opts);
      break;
    case 'sniper':
      drawSniperShip(ctx, opts);
      break;
    case 'phase_jumper':
      drawPhaseJumperShip(ctx, opts);
      break;
    case 'medic':
      drawMedicShip(ctx, opts);
      break;
    case 'carrier':
      drawCarrierShip(ctx, opts);
      break;
    case 'juggernaut':
      drawJuggernautShip(ctx, opts);
      break;
    case 'mortar':
      drawMortarShip(ctx, opts);
      break;
    case 'incubator':
      drawIncubatorShip(ctx, opts);
      break;
    case 'brood_queen':
      drawBroodQueenShip(ctx, opts);
      break;
    case 'berserker':
      drawBerserkerShip(ctx, opts);
      break;
    case 'rammer':
      drawRammerShip(ctx, opts);
      break;
    case 'breaker':
      drawBreakerShip(ctx, opts);
      break;
    case 'jammer':
      drawJammerShip(ctx, opts);
      break;
    case 'leech':
      drawLeechShip(ctx, opts);
      break;
    case 'siphon':
      drawSiphonShip(ctx, opts);
      break;
    case 'chrono':
      drawChronoShip(ctx, opts);
      break;
    case 'linker':
      drawLinkerShip(ctx, opts);
      break;
    case 'shield_proj':
      drawShieldProjShip(ctx, opts);
      break;
    case 'stealth':
      drawStealthShip(ctx, opts);
      break;
    case 'warper':
      drawWarperShip(ctx, opts);
      break;
    case 'mirror':
      drawMirrorShip(ctx, opts);
      break;
    case 'reflector':
      drawReflectorShip(ctx, opts);
      break;
    case 'splitter':
      drawSplitterShip(ctx, opts);
      break;
    case 'volatile':
      drawVolatileShip(ctx, opts);
      break;
    case 'parasite':
      drawParasiteShip(ctx, opts);
      break;
    case 'cryo_drone':
      drawCryoDroneShip(ctx, opts);
      break;
    case 'commander':
      drawCommanderShip(ctx, opts);
      break;
    case 'nexus_guard':
      drawNexusGuardShip(ctx, opts);
      break;
    case 'quantum_wraith':
      drawQuantumWraithShip(ctx, opts);
      break;
    case 'void_weaver':
      drawVoidWeaverShip(ctx, opts);
      break;
    case 'null_paladin':
      drawNullPaladinShip(ctx, opts);
      break;
    case 'rift_colossus':
      drawRiftColossusShip(ctx, opts);
      break;
    case 'chrono_archon':
      drawChronoArchonShip(ctx, opts);
      break;
    case 'astral_lancer':
      drawAstralLancerShip(ctx, opts);
      break;
    case 'singularity_orb':
      drawSingularityOrbShip(ctx, opts);
      break;
    case 'entropy_sentinel':
      drawEntropySentinelShip(ctx, opts);
      break;
    case 'abyssal_leecher':
      drawAbyssalLeecherShip(ctx, opts);
      break;
    case 'cosmic_juggernaut':
      drawCosmicJuggernautShip(ctx, opts);
      break;
    case 'base_siege_boss':
      drawBaseSiegeBossShip(ctx, opts);
      break;
    // 8 new Acts 7–10 multi-layered ships (zero shadowBlur)
    case 'grav_drifter':
    case 'corrosive_bomber':
    case 'chrono_stalker':
    case 'aegis_frigate':
    case 'prism_interceptor':
    case 'siege_breacher':
    case 'ew_saboteur':
    case 'reactor_kamikaze':
      drawAct7to10Ship(ctx, opts);
      break;
    default:
      drawScoutShip(ctx, opts);
      break;
  }

  // Universal 2.5D bevel highlight + reactive boost wake + destructible armor damage stages (0 shadowBlur)
  if (!opts.locked) {
    drawEnemyArmorDamageAndHighlights(ctx, opts);
  }

  ctx.restore();
}

function drawEnemyArmorDamageAndHighlights(
  ctx: CanvasRenderingContext2D,
  opts: EnemyShipRenderOptions
): void {
  const { time, hpRatio, afterburnerBoost, elite, hitFlash } = opts;

  // Subtle 2.5D specular bevel facet on forward upper hull
  if (!hitFlash) {
    ctx.save();
    ctx.fillStyle = 'rgba(241, 245, 249, 0.12)';
    ctx.beginPath();
    ctx.moveTo(0, 11);
    ctx.lineTo(5.5, 2);
    ctx.lineTo(2.5, -5);
    ctx.lineTo(-2.5, -5);
    ctx.lineTo(-5.5, 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Enhanced afterburner / elite reactive wake streaks
  if (afterburnerBoost || elite) {
    const streakLen = (afterburnerBoost ? 14 : 9) + Math.sin(time * 34) * 3;
    ctx.save();
    ctx.globalAlpha = afterburnerBoost ? 0.52 : 0.3;
    ctx.fillStyle = elite ? '#FBBF24' : '#FB7185';
    for (const sx of [-5.5, 5.5]) {
      ctx.beginPath();
      ctx.moveTo(sx - 1.8, -12);
      ctx.lineTo(sx, -12 - streakLen);
      ctx.lineTo(sx + 1.8, -12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Destructible armor stages based on HP ratio (<72% cracked & chipped, <42% heavy hull breach & sparks)
  if (hpRatio === undefined || hpRatio >= 0.72) return;

  ctx.save();
  // Stage 1 (<72% HP): Chipped armor notch on starboard flank + glowing thermal crack
  ctx.fillStyle = '#020617';
  ctx.beginPath();
  ctx.moveTo(7, -4);
  ctx.lineTo(13, -1);
  ctx.lineTo(10, 4);
  ctx.lineTo(6, 1);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#FB923C';
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(6.5, -2.5);
  ctx.lineTo(2, 1.5);
  ctx.lineTo(5, 6);
  ctx.stroke();

  // Stage 2 (<42% HP): Deep port armor fracture, exposed unstable core & flickering electrical sparks
  if (hpRatio < 0.42) {
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.moveTo(-7, 2);
    ctx.lineTo(-13.5, 5);
    ctx.lineTo(-9.5, 10);
    ctx.lineTo(-5.5, 6.5);
    ctx.closePath();
    ctx.fill();

    // Glowing molten fracture seam
    ctx.strokeStyle = '#F43F5E';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-6, 3);
    ctx.lineTo(-1, -1);
    ctx.lineTo(-4.5, -6.5);
    ctx.stroke();

    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(-5.5, 2.8);
    ctx.lineTo(-1.2, -0.8);
    ctx.stroke();

    // Exposed flickering core breach
    const sparkPulse = 0.55 + Math.sin(time * 26) * 0.45;
    ctx.globalAlpha = sparkPulse * 0.55;
    ctx.fillStyle = '#FB923C';
    ctx.beginPath();
    ctx.arc(0, 1, 5.2, 0, Math.PI * 2);
    ctx.fill();

    // Deterministic trailing smoke/spark pips (0 allocations)
    const p1 = (time * 3.2) % 1;
    ctx.globalAlpha = (1 - p1) * 0.85;
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(6 + p1 * 6, -3 - p1 * 9, 2, 2);

    const p2 = (time * 2.7 + 0.5) % 1;
    ctx.globalAlpha = (1 - p2) * 0.45;
    ctx.fillStyle = '#94A3B8';
    ctx.beginPath();
    ctx.arc(-6 - p2 * 5, 2 - p2 * 11, 2.2 + p2 * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawAct7to10Ship(ctx: CanvasRenderingContext2D, opts: EnemyShipRenderOptions): void {
  const {
    type,
    time,
    hitFlash = false,
    muzzleFlash = 0,
    locked = false,
    elite = false,
    hpRatio = 1,
    sniperAimProgress = 0,
  } = opts;
  const pulse = 0.5 + 0.5 * Math.sin(time * 9);

  const basePal =
    type === 'corrosive_bomber'
      ? {
          hullDark: '#0C2115',
          hullMid: '#143823',
          hullLight: '#1E5234',
          accent: '#4ADE80',
          glow: '#86EFAC',
          flameOuter: '#22C55E',
          flameCore: '#DCFCE7',
        }
      : type === 'chrono_stalker'
        ? {
            hullDark: '#161E2E',
            hullMid: '#243248',
            hullLight: '#475569',
            accent: '#E2E8F0',
            glow: '#93C5FD',
            flameOuter: '#60A5FA',
            flameCore: '#F8FAFC',
          }
        : type === 'aegis_frigate'
          ? {
              hullDark: '#0A1E2B',
              hullMid: '#12354A',
              hullLight: '#1D5270',
              accent: '#38BDF8',
              glow: '#67E8F9',
              flameOuter: '#0EA5E9',
              flameCore: '#E0F2FE',
            }
          : type === 'prism_interceptor'
            ? {
                hullDark: '#240B1D',
                hullMid: '#3F1233',
                hullLight: '#6B1F56',
                accent: '#F472B6',
                glow: '#FBCFE8',
                flameOuter: '#EC4899',
                flameCore: '#FDF2F8',
              }
            : type === 'siege_breacher'
              ? {
                  hullDark: '#26130A',
                  hullMid: '#432010',
                  hullLight: '#6B3419',
                  accent: '#FB923C',
                  glow: '#FDBA74',
                  flameOuter: '#F97316',
                  flameCore: '#FFEDD5',
                }
              : type === 'ew_saboteur'
                ? {
                    hullDark: '#231D08',
                    hullMid: '#3D320E',
                    hullLight: '#5E4D14',
                    accent: '#FACC15',
                    glow: '#FEF08A',
                    flameOuter: '#EAB308',
                    flameCore: '#FEF9C3',
                  }
                : type === 'reactor_kamikaze'
                  ? {
                      hullDark: '#1E092C',
                      hullMid: '#36124F',
                      hullLight: '#581C87',
                      accent: '#C084FC',
                      glow: '#E9D5FF',
                      flameOuter: '#A855F7',
                      flameCore: '#FAF5FF',
                    }
                  : {
                      // grav_drifter
                      hullDark: '#0A1A2E',
                      hullMid: '#132F52',
                      hullLight: '#1E4A7D',
                      accent: '#38BDF8',
                      glow: '#7DD3FC',
                      flameOuter: '#0284C7',
                      flameCore: '#E0F2FE',
                    };

  const p = resolvePalette(basePal, opts);

  // Layer 1: Twin reactive thrusters with nozzle housings
  const thrusterOffset = type === 'corrosive_bomber' ? 10 : type === 'siege_breacher' ? 11 : 6.5;
  drawThruster(ctx, -thrusterOffset, -13, 4.4, 9.5, p.flameOuter, p.flameCore, time, 0, locked);
  drawThruster(ctx, thrusterOffset, -13, 4.4, 9.5, p.flameOuter, p.flameCore, time, 1.4, locked);

  // Layer 2 & 3: Distinct 5-layer sci-fi hulls, armor bevels, barrels & unique modules
  ctx.save();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = p.outline;

  if (type === 'grav_drifter') {
    // Грави-Дрифтер: дисковый перехватчик с боковыми грави-стабилизаторами и спаренными пушками
    if (!locked) softGlow(ctx, 0, 0, 19, p.accent, 0.2);
    // Lateral grav-wings
    ctx.fillStyle = p.hullDark;
    mirrorPoly(ctx, [
      [11, -9],
      [21, -3],
      [20, 6],
      [12, 9],
    ]);
    ctx.fill();
    ctx.stroke();
    // Main saucer hull
    ctx.fillStyle = p.hullMid;
    ctx.beginPath();
    ctx.ellipse(0, 0, 15.5, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Upper armor deck
    ctx.fillStyle = p.hullLight;
    ctx.beginPath();
    ctx.ellipse(0, -1, 10, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Rotating grav ring
    if (!locked) {
      ctx.strokeStyle = p.accent;
      ctx.lineWidth = 1.3;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.ellipse(0, 0, 18.5, 6.2, Math.sin(time * 3) * 0.25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    drawBarrel(ctx, -6, 8, 8, 2.2, p.accent, locked, hitFlash);
    drawBarrel(ctx, 6, 8, 8, 2.2, p.accent, locked, hitFlash);
    drawPanelBevel(ctx, -9, -4, 9, -4, locked);
    drawCanopy(ctx, 0, 2, 3.8, 5.2, p.glow, locked, hitFlash);
  } else if (type === 'corrosive_bomber') {
    // Коррозийный Бомбардир: двухкорпусный катамаран с 4 кислотными резервуарами и бомболюками
    ctx.fillStyle = p.hullDark;
    mirrorPoly(ctx, [
      [5, -14],
      [17, -12],
      [18, 9],
      [13, 16],
      [5, 13],
    ]);
    ctx.fill();
    ctx.stroke();
    // Central bridge
    ctx.fillStyle = p.hullMid;
    poly(ctx, [
      [-8, -10],
      [8, -10],
      [10, 8],
      [0, 14],
      [-10, 8],
    ]);
    ctx.fill();
    ctx.stroke();
    // Armor ribs
    drawPanelBevel(ctx, -14, -5, -7, -5, locked);
    drawPanelBevel(ctx, 7, -5, 14, -5, locked);
    // Glowing acid canisters on both hulls
    if (!locked) {
      for (const sx of [-11.5, 11.5]) {
        softGlow(ctx, sx, 2, 6.5, p.accent, 0.35 + pulse * 0.15);
        ctx.fillStyle = p.accent;
        ctx.beginPath();
        ctx.ellipse(sx, 2, 3.2, 6.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = p.glow;
        ctx.fillRect(sx - 1.1, -2.5, 2.2, 8.5);
      }
    }
    drawBarrel(ctx, -9, 12, 6.5, 2.6, p.accent, locked, hitFlash);
    drawBarrel(ctx, 9, 12, 6.5, 2.6, p.accent, locked, hitFlash);
    drawCanopy(ctx, 0, 1, 3.6, 4.8, p.glow, locked, hitFlash);
  } else if (type === 'chrono_stalker') {
    // Хроно-Сталкер: стреловидный стелс-истребитель с временными стабилизаторами
    ctx.fillStyle = p.hullDark;
    mirrorPoly(ctx, [
      [0, 20],
      [5, 8],
      [16, -6],
      [12, -14],
      [4, -10],
      [0, -14],
    ]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = p.hullMid;
    mirrorPoly(ctx, [
      [0, 16],
      [6, 2],
      [10, -8],
      [0, -6],
    ]);
    ctx.fill();
    ctx.stroke();
    // Chrono wing blades & dial accents
    if (!locked) {
      ctx.strokeStyle = p.glow;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(-12, -5);
      ctx.lineTo(-4, 7);
      ctx.moveTo(12, -5);
      ctx.lineTo(4, 7);
      ctx.stroke();
    }
    drawPanelBevel(ctx, -6, 0, 6, 0, locked);
    drawBarrel(ctx, 0, 14, 7.5, 2.2, p.accent, locked, hitFlash);
    drawCanopy(ctx, 0, 3, 3.0, 6.2, p.glow, locked, hitFlash);
  } else if (type === 'aegis_frigate') {
    // Эгида-Фрегат: широкий фрегат поддержки с вращающейся тарелкой проектора щита
    ctx.fillStyle = p.hullDark;
    mirrorPoly(ctx, [
      [14, -13],
      [19, -2],
      [16, 10],
      [7, 16],
      [0, 18],
    ]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = p.hullMid;
    mirrorPoly(ctx, [
      [10, -9],
      [13, 4],
      [0, 13],
    ]);
    ctx.fill();
    ctx.stroke();
    // Rotating shield projector dish
    ctx.save();
    ctx.translate(0, 1);
    ctx.rotate(time * 2.2);
    ctx.strokeStyle = locked ? '#475569' : p.glow;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-7.5, 0);
    ctx.lineTo(7.5, 0);
    ctx.moveTo(0, -7.5);
    ctx.lineTo(0, 7.5);
    ctx.stroke();
    ctx.restore();
    if (!locked) softGlow(ctx, 0, 1, 9, p.glow, 0.3 + pulse * 0.2);
    drawBarrel(ctx, -10, 10, 6, 2.2, p.accent, locked, hitFlash);
    drawBarrel(ctx, 10, 10, 6, 2.2, p.accent, locked, hitFlash);
    drawCanopy(ctx, 0, 1, 3.4, 3.4, '#FFFFFF', locked, hitFlash);
  } else if (type === 'prism_interceptor') {
    // Призматический Перехватчик: кристальный истребитель с фокусирующей лазерной линзой
    ctx.fillStyle = p.hullDark;
    mirrorPoly(ctx, [
      [0, 21],
      [7, 10],
      [17, -1],
      [11, -14],
      [4, -15],
      [0, -10],
    ]);
    ctx.fill();
    ctx.stroke();
    // Inner crystalline prism facets
    ctx.fillStyle = p.hullLight;
    mirrorPoly(ctx, [
      [0, 16],
      [9, 0],
      [5, -10],
      [0, -7],
    ]);
    ctx.fill();
    ctx.stroke();
    // Focusing laser lens & charge ring
    if (!locked) {
      const charge = Math.max(pulse * 0.4, sniperAimProgress);
      softGlow(ctx, 0, 14, 5.5 + charge * 5, p.accent, 0.35 + charge * 0.4);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 14, 2.4 + charge * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    drawBarrel(ctx, -5.5, 9, 8.5, 2.0, p.accent, locked, hitFlash);
    drawBarrel(ctx, 5.5, 9, 8.5, 2.0, p.accent, locked, hitFlash);
    drawCanopy(ctx, 0, 1, 3.2, 5.8, p.glow, locked, hitFlash);
  } else if (type === 'siege_breacher') {
    // Осадный Пробойник: тяжёлый таранный клин с анимированным вращающимся плазменным буром
    ctx.fillStyle = p.hullDark;
    mirrorPoly(ctx, [
      [18, -14],
      [20, 4],
      [14, 13],
      [6, 15],
      [0, 16],
    ]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = p.hullMid;
    mirrorPoly(ctx, [
      [13, -10],
      [14, 6],
      [6, 12],
      [0, 13],
    ]);
    ctx.fill();
    ctx.stroke();
    drawPanelBevel(ctx, -13, -4, 13, -4, locked);
    drawPanelBevel(ctx, -11, 4, 11, 4, locked);
    // Animated spinning plasma drill cone at nose
    ctx.fillStyle = locked ? '#475569' : '#EA580C';
    poly(ctx, [
      [-6.5, 12],
      [6.5, 12],
      [0, 25],
    ]);
    ctx.fill();
    ctx.stroke();
    if (!locked) {
      const phase = (time * 12) % 1;
      ctx.strokeStyle = '#FEF3C7';
      ctx.lineWidth = 1.4;
      for (let k = 0; k < 3; k++) {
        const t = (k / 3 + phase) % 1;
        const y = 13 + t * 10;
        const hw = (1 - t) * 5.6;
        ctx.beginPath();
        ctx.moveTo(-hw, y);
        ctx.lineTo(hw, y + 1.5);
        ctx.stroke();
      }
      softGlow(ctx, 0, 22, 6, p.glow, 0.35 + pulse * 0.25);
    }
    drawBarrel(ctx, -12, 9, 6.5, 2.8, p.accent, locked, hitFlash);
    drawBarrel(ctx, 12, 9, 6.5, 2.8, p.accent, locked, hitFlash);
    drawCanopy(ctx, 0, 1, 4.2, 4.5, p.glow, locked, hitFlash);
  } else if (type === 'ew_saboteur') {
    // Дрон-Диверсант: корвет РЭБ с разведёнными антеннами и мигающими маячками помех
    ctx.fillStyle = p.hullDark;
    mirrorPoly(ctx, [
      [0, 16],
      [14, 2],
      [11, -11],
      [5, -14],
      [0, -11],
    ]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = p.hullMid;
    mirrorPoly(ctx, [
      [0, 12],
      [8, 0],
      [6, -8],
      [0, -7],
    ]);
    ctx.fill();
    ctx.stroke();
    // EW jamming antennae + blinking beacons
    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(-18, -16);
    ctx.moveTo(10, -5);
    ctx.lineTo(18, -16);
    ctx.stroke();
    if (!locked) {
      const blink = Math.sin(time * 16) > 0;
      for (const sx of [-18, 18]) {
        softGlow(ctx, sx, -16, blink ? 5.5 : 3.2, p.accent, blink ? 0.65 : 0.25);
        ctx.fillStyle = blink ? '#FFFFFF' : p.accent;
        ctx.beginPath();
        ctx.arc(sx, -16, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    drawBarrel(ctx, -6, 8, 6, 2.0, p.accent, locked, hitFlash);
    drawBarrel(ctx, 6, 8, 6, 2.0, p.accent, locked, hitFlash);
    drawCanopy(ctx, 0, 2, 3.6, 4.4, p.glow, locked, hitFlash);
  } else {
    // reactor_kamikaze: торпеда с открытым пульсирующим фиолетовым реакторным ядром
    ctx.fillStyle = p.hullDark;
    mirrorPoly(ctx, [
      [0, 21],
      [8, 10],
      [14, -4],
      [13, -14],
      [5, -10],
      [0, -13],
    ]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = p.hullMid;
    mirrorPoly(ctx, [
      [0, 17],
      [6, 5],
      [8, -7],
      [0, -9],
    ]);
    ctx.fill();
    ctx.stroke();
    // Unstable pulsing purple reactor core (matches Codex!)
    if (!locked) {
      const coreR = 5.4 + pulse * 2.2;
      softGlow(ctx, 0, 2, coreR * 2.1, '#A855F7', 0.45 + pulse * 0.35);
      ctx.fillStyle = '#C084FC';
      ctx.beginPath();
      ctx.arc(0, 2, coreR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 2, coreR * 0.48, 0, Math.PI * 2);
      ctx.fill();
      // Containment prongs
      ctx.strokeStyle = '#E9D5FF';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, 2, coreR + 2.4, time * 4, time * 4 + Math.PI * 1.3);
      ctx.stroke();
    } else {
      drawCanopy(ctx, 0, 2, 4.5, 4.5, p.glow, locked, hitFlash);
    }
  }

  // Damage hull cracks below 70% HP
  if (!locked && hpRatio < 0.7) {
    ctx.strokeStyle = hpRatio < 0.4 ? '#FB7185' : '#FDE047';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-4, -3);
    ctx.lineTo(1, 2);
    ctx.lineTo(-2, 7);
    if (hpRatio < 0.4) {
      ctx.moveTo(4, -5);
      ctx.lineTo(2, 1);
      ctx.lineTo(6, 5);
    }
    ctx.stroke();
  }

  // Elite golden command trim (previously missing on Act 7-10 ships!)
  if (elite && !locked) {
    drawEliteCommandTrim(ctx, 16, 18, -12, time);
  }

  // Layer 5: Muzzle flash
  if (muzzleFlash > 0.05 && !locked) {
    drawMuzzleFlash(ctx, 0, 19, muzzleFlash, p.accent, 6.5);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Zero-ShadowBlur Enemy Projectiles (Plasma Bolts, Sniper Lances, Mortar Shells, Rockets)
// ---------------------------------------------------------------------------

export function drawEnemyProjectile(
  ctx: CanvasRenderingContext2D,
  opts: EnemyProjectileRenderOptions
): void {
  const { kind, x, y, vx = 0, vy, color, time, hitFlash = false } = opts;
  const angle = Math.atan2(vy, vx);

  ctx.save();
  ctx.translate(x, y);

  if (kind === 'cluster_shell') {
    const r = opts.radius || 11;
    const pulse = 1 + 0.18 * Math.sin(time * 22);
    // Zero-shadowBlur pulsing crimson-amber cluster warhead
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = '#F43F5E';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.65 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.95;
    ctx.fillStyle = '#E11D48';
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Fragmentation seam lines
    ctx.save();
    ctx.rotate(time * 5);
    ctx.strokeStyle = '#FFFBEB';
    ctx.lineWidth = 1.3;
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.35, Math.sin(a) * r * 0.35);
      ctx.lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95);
      ctx.stroke();
    }
    ctx.restore();

    // Bright white-yellow core
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.45 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (kind === 'poison_capsule') {
    const r = opts.radius || 8.5;
    const pulse = 1 + 0.14 * Math.sin(time * 16);
    ctx.rotate(angle);
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = '#A855F7';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.6 * pulse, r * 1.25 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.96;
    ctx.fillStyle = '#22C55E';
    ctx.strokeStyle = '#E879F9';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.15, r * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ECFDF5';
    ctx.beginPath();
    ctx.ellipse(r * 0.2, 0, r * 0.45, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (kind === 'boss_orb') {
    const r = opts.radius || 20;
    softGlow(ctx, 0, 0, r * 1.45, '#FB923C', 0.34);
    ctx.fillStyle = hitFlash ? '#FFFFFF' : 'rgba(234, 88, 12, 0.92)';
    ctx.strokeStyle = '#FED7AA';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.56, time * 5, time * 5 + Math.PI * 1.45);
    ctx.stroke();

    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2);
    ctx.fill();

    if (opts.hp !== undefined && opts.maxHp) {
      const bw = 34;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
      ctx.fillRect(-bw / 2, -r - 8, bw, 4);
      ctx.fillStyle = '#FB923C';
      ctx.fillRect(-bw / 2, -r - 8, bw * Math.max(0, opts.hp / opts.maxHp), 4);
    }
    ctx.restore();
    return;
  }

  if (kind === 'mortar_shell') {
    const r = opts.radius || 11;
    // Parabolic glowing flight-arc wake trailing behind shell
    ctx.save();
    ctx.rotate(angle - Math.PI / 2);
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.35)';
    ctx.lineWidth = 2.0;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(0, -r * 3.4);
    ctx.quadraticCurveTo(r * 0.65, -r * 1.7, 0, -r * 0.4);
    ctx.stroke();
    ctx.setLineDash([]);

    // Fiery exhaust trail behind mortar warhead
    ctx.fillStyle = 'rgba(249, 115, 22, 0.32)';
    poly(ctx, [
      [-r * 0.52, -r * 0.3],
      [0, -r * 2.5],
      [r * 0.52, -r * 0.3],
    ]);
    ctx.fill();

    // Armored mortar bomb body with tail fins
    softGlow(ctx, 0, 0, r * 1.4, '#F97316', 0.32);
    ctx.fillStyle = hitFlash ? '#FFFFFF' : '#431407';
    ctx.strokeStyle = '#FDBA74';
    ctx.lineWidth = 1.4;
    poly(ctx, [
      [0, r * 1.15],
      [r * 0.66, r * 0.2],
      [r * 0.68, -r * 0.72],
      [r * 0.96, -r * 1.05],
      [-r * 0.96, -r * 1.05],
      [-r * 0.68, -r * 0.72],
      [-r * 0.66, r * 0.2],
    ]);
    ctx.fill();
    ctx.stroke();

    // Glowing warhead core nose
    ctx.fillStyle = '#FB923C';
    ctx.beginPath();
    ctx.arc(0, r * 0.25, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(0, r * 0.25, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (opts.hp !== undefined && opts.maxHp) {
      ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
      ctx.fillRect(-11, -r - 7, 22, 3.2);
      ctx.fillStyle = '#FB923C';
      ctx.fillRect(-11, -r - 7, 22 * Math.max(0, opts.hp / opts.maxHp), 3.2);
    }
    ctx.restore();
    return;
  }

  if (kind === 'ice_shard') {
    const r = opts.radius || 14;
    softGlow(ctx, 0, 0, r * 1.25, '#38BDF8', 0.25);
    ctx.fillStyle = hitFlash ? '#FFFFFF' : '#0284C7';
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 1.5;
    poly(ctx, [
      [0, r],
      [r * 0.68, -r * 0.15],
      [0, -r * 0.9],
      [-r * 0.68, -r * 0.15],
    ]);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#BAE6FD';
    poly(ctx, [
      [0, r * 0.6],
      [r * 0.28, -r * 0.15],
      [0, -r * 0.5],
      [-r * 0.28, -r * 0.15],
    ]);
    ctx.fill();

    if (opts.hp !== undefined && opts.maxHp) {
      const bw = 24;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
      ctx.fillRect(-bw / 2, -r - 7, bw, 3.5);
      ctx.fillStyle = '#7DD3FC';
      ctx.fillRect(-bw / 2, -r - 7, bw * Math.max(0, opts.hp / opts.maxHp), 3.5);
    }
    ctx.restore();
    return;
  }

  ctx.rotate(angle);

  if (kind === 'boss_debuff') {
    // High-speed glowing diamond lance + trailing streak (NO shadowBlur)
    ctx.globalAlpha = 0.32;
    ctx.fillStyle = color;
    poly(ctx, [
      [15, 0],
      [0, -8.5],
      [-34, 0],
      [0, 8.5],
    ]);
    ctx.fill();

    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    poly(ctx, [
      [13, 0],
      [0, -6.8],
      [-14, 0],
      [0, 6.8],
    ]);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    poly(ctx, [
      [7, 0],
      [0, -3.0],
      [-7, 0],
      [0, 3.0],
    ]);
    ctx.fill();
  } else if (kind === 'sniper_bolt') {
    // Elongated piercing crimson sniper laser bolt
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = color;
    ctx.fillRect(-20, -4.4, 34, 8.8);

    ctx.globalAlpha = 0.95;
    ctx.fillStyle = color;
    poly(ctx, [
      [15, 0],
      [6, -2.5],
      [-18, -1.2],
      [-22, 0],
      [-18, 1.2],
      [6, 2.5],
    ]);
    ctx.fill();

    ctx.fillStyle = '#FFF1F2';
    ctx.fillRect(-10, -1.0, 22, 2.0);
  } else if (kind === 'rocket') {
    // Expressive missile with smoky-fiery exhaust tail
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#94A3B8';
    ctx.beginPath();
    ctx.arc(-11, 0, 3.2, 0, Math.PI * 2);
    ctx.arc(-16, 0, 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.9;
    ctx.fillStyle = '#F97316';
    poly(ctx, [
      [-4, -2.2],
      [-12, 0],
      [-4, 2.2],
    ]);
    ctx.fill();

    ctx.globalAlpha = 1;
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#070B14';
    ctx.lineWidth = 0.8;
    poly(ctx, [
      [7.5, 0],
      [2, -2.6],
      [-5, -2.6],
      [-7, -4.2],
      [-5, 0],
      [-7, 4.2],
      [-5, 2.6],
      [2, 2.6],
    ]);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.fillRect(1.5, -1.5, 4.5, 3.0);
  } else {
    // High-contrast tapered plasma bolt (bright white/yellow core + vivid colored outline, zero shadowBlur)
    const r = opts.radius || 4.0;
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = color;
    poly(ctx, [
      [r * 3.2, 0],
      [0, -r * 1.55],
      [-r * 3.9, 0],
      [0, r * 1.55],
    ]);
    ctx.fill();

    ctx.globalAlpha = 0.98;
    ctx.fillStyle = color;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 0.85;
    poly(ctx, [
      [r * 2.5, 0],
      [0, -r * 1.0],
      [-r * 2.8, 0],
      [0, r * 1.0],
    ]);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.ellipse(r * 0.35, 0, r * 1.2, r * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(r * 0.55, 0, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Zero-ShadowBlur Enemy Attack & Special Ability Beams / Arcs
// ---------------------------------------------------------------------------

export function drawEnemySpecialBeam(
  ctx: CanvasRenderingContext2D,
  opts: EnemySpecialBeamOptions
): void {
  const { kind, x1, y1, x2 = x1, y2 = y1, color, progress, time } = opts;
  const alpha = Math.max(0, 1 - progress);

  ctx.save();
  ctx.lineCap = 'round';

  if (kind === 'medic_heal') {
    // Pulsing emerald repair beam from medic emitter to ally
    ctx.strokeStyle = '#10B981';
    ctx.globalAlpha = alpha * 0.38;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.strokeStyle = '#6EE7B7';
    ctx.globalAlpha = alpha * 0.95;
    ctx.lineWidth = 2.0;
    ctx.setLineDash([6, 4]);
    ctx.lineDashOffset = -time * 48;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Small glowing cross pulse at target end
    ctx.fillStyle = '#A7F3D0';
    ctx.globalAlpha = alpha;
    ctx.fillRect(x2 - 1.2, y2 - 4.5, 2.4, 9);
    ctx.fillRect(x2 - 4.5, y2 - 1.2, 9, 2.4);
  } else if (kind === 'siphon_drain') {
    // Violet-crimson siphoning energy beam with flowing drain beads moving from target -> ship
    ctx.strokeStyle = '#A855F7';
    ctx.globalAlpha = alpha * 0.36;
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.strokeStyle = '#FB7185';
    ctx.globalAlpha = alpha * 0.92;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Animated energy beads pulled back toward caster (x1, y1)
    ctx.fillStyle = '#FDE047';
    for (let k = 0; k < 3; k++) {
      const f = (1 - ((time * 2.2 + k * 0.33) % 1));
      const bx = x1 + (x2 - x1) * f;
      const by = y1 + (y2 - y1) * f;
      ctx.beginPath();
      ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'energy_link' || kind === 'shield_tether') {
    // Cyan-teal energy tether connecting Linker / Shield Projector to allies
    ctx.strokeStyle = color || '#22D3EE';
    ctx.globalAlpha = alpha * 0.34;
    ctx.lineWidth = 5.2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.strokeStyle = '#E0F2FE';
    ctx.globalAlpha = alpha * 0.88;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    ctx.lineDashOffset = -time * 32;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (kind === 'jammer_wave') {
    // Expanding red concentric radio-interference arcs radiating from Jammer antenna
    const maxR = opts.radius || 52;
    for (let k = 0; k < 2; k++) {
      const rp = Math.min(1, progress + k * 0.25);
      const r = 6 + rp * maxR;
      ctx.strokeStyle = k === 0 ? '#F43F5E' : '#F472B6';
      ctx.globalAlpha = Math.max(0, (1 - rp) * 0.88);
      ctx.lineWidth = 2.4 * (1 - rp * 0.45);
      ctx.beginPath();
      ctx.arc(x1, y1, r, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
  } else if (kind === 'sniper_fire_beam') {
    // Thick burning laser beam flash in the instant a Sniper fires
    const w = 10.5 * (1 - progress * 0.65);
    ctx.strokeStyle = '#F43F5E';
    ctx.globalAlpha = alpha * 0.48;
    ctx.lineWidth = w * 1.8;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.strokeStyle = '#FDA4AF';
    ctx.globalAlpha = alpha * 0.92;
    ctx.lineWidth = w * 0.85;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.globalAlpha = alpha;
    ctx.lineWidth = Math.max(1.2, w * 0.34);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  } else if (kind === 'melee_cannon') {
    // Point-blank muzzle shot from nose cannons into Bastion / Wall
    ctx.strokeStyle = color || '#FB7185';
    ctx.globalAlpha = alpha * 0.45;
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.strokeStyle = '#FFFBEB';
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Contact spark flash at impact point
    ctx.fillStyle = color || '#FB923C';
    ctx.globalAlpha = alpha * 0.65;
    ctx.beginPath();
    ctx.arc(x2, y2, 7.5 * (0.5 + progress * 0.8), 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'melee_ram_arc') {
    // Bright plasma ram shock-crescent at contact point
    const r = (opts.radius || 18) * (0.65 + progress * 0.65);
    ctx.strokeStyle = color || '#F97316';
    ctx.globalAlpha = alpha * 0.45;
    ctx.lineWidth = 7.0 * (1 - progress * 0.4);
    ctx.beginPath();
    ctx.arc(x1, y1, r, Math.PI * 0.12, Math.PI * 0.88);
    ctx.stroke();

    ctx.strokeStyle = '#FEF08A';
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 2.8 * (1 - progress * 0.4);
    ctx.beginPath();
    ctx.arc(x1, y1, r * 0.94, Math.PI * 0.16, Math.PI * 0.84);
    ctx.stroke();
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// DPR-Aware Preview Renderer for Archive & Briefing Cards
// ---------------------------------------------------------------------------

export function getEnemyShipPreviewScale(type: EnemyType | 'base_siege_boss'): number {
  switch (type) {
    case 'scout':
    case 'parasite':
      return 1.24;
    case 'juggernaut':
    case 'carrier':
    case 'brood_queen':
    case 'nexus_guard':
    case 'rift_colossus':
    case 'cosmic_juggernaut':
      return 0.98;
    case 'base_siege_boss':
      return 0.88;
    case 'shieldbearer':
    case 'rammer':
    case 'breaker':
    case 'commander':
    case 'incubator':
    case 'mortar':
    case 'entropy_sentinel':
    case 'abyssal_leecher':
      return 1.05;
    default:
      return 1.15;
  }
}

export function renderEnemyShipPreviewCanvas(
  canvas: HTMLCanvasElement,
  type: EnemyType | 'base_siege_boss',
  size: number,
  options?: { locked?: boolean; elite?: boolean; time?: number; hpRatio?: number }
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const targetPx = Math.round(size * dpr);
  if (canvas.width !== targetPx || canvas.height !== targetPx) {
    canvas.width = targetPx;
    canvas.height = targetPx;
  }

  const locked = Boolean(options?.locked);
  const time = options?.time ?? 0.85;

  ctx.save();
  ctx.scale(targetPx / 64, targetPx / 64);

  ctx.clearRect(0, 0, 64, 64);
  ctx.fillStyle = '#0B1120';
  ctx.beginPath();
  ctx.roundRect(1, 1, 62, 62, 10);
  ctx.fill();

  // Subtle tactical reticle grid
  ctx.strokeStyle = locked ? 'rgba(148,163,184,0.05)' : 'rgba(148,163,184,0.08)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(32, 6);
  ctx.lineTo(32, 58);
  ctx.moveTo(6, 32);
  ctx.lineTo(58, 32);
  ctx.stroke();

  ctx.strokeStyle = locked ? 'rgba(148,163,184,0.12)' : 'rgba(148,163,184,0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(1, 1, 62, 62, 10);
  ctx.stroke();

  ctx.save();
  ctx.translate(32, 32);
  const s = getEnemyShipPreviewScale(type);
  ctx.scale(s, s);
  drawEnemyShip(ctx, {
    type,
    time,
    locked,
    elite: options?.elite,
    hpRatio: options?.hpRatio,
    isPreview: true,
    sniperAimProgress: 0.45,
    bayCharge: 0.35,
    shieldActive: true,
    reflectActive: type === 'reflector',
  });
  ctx.restore();

  ctx.restore();
}
