import {
  BossVisualArchetype,
  BossVisualPalette,
  getBossOverhaulProfile,
} from '../config/bossOverhaulConfig';
import type { EnemyType } from '../types/game';

/**
 * Pure 6-layer 2.5D top-down cosmic flagship renderer for all Bosses (Acts 1–10).
 * Performance contract:
 * - STRICTLY ZERO `ctx.shadowBlur` anywhere in this module.
 * - All glows, thrusters, weapon charges, and cracks use layered translucent fills/strokes (`globalAlpha`).
 * - Supports `window.devicePixelRatio` via `renderBossFlagshipPreview`.
 */

export interface BossRenderParams {
  type: EnemyType;
  time: number;
  hpRatio?: number;
  bossPhase?: 1 | 2 | 3;
  omega?: boolean;
  hitFlash?: boolean;
  slowed?: boolean;
  locked?: boolean;
  /** Roll/bank tilt in radians (±0.105 rad ≈ ±6°) during lateral movement */
  bankAngle?: number;
  /** Lateral maneuvering thrust (-1..1): positive = moving right (fires left RCS), negative = moving left (fires right RCS) */
  lateralThrust?: number;
  /** Vector from boss center toward Hero (used to aim deck turrets) */
  aimTargetDx?: number;
  aimTargetDy?: number;
  /** 0..1 how wide reactor core blast shutters are opened (vulnerability / overheat / overcharge) */
  coreOpenAmount?: number;
  /** 0..1 telegraph weapon charge intensity directly on barrels */
  chargeProgress?: number;
  /** 0..1 weapon kickback recoil */
  weaponRecoil?: number;
  /** True during golden overheat or reactor overcharge */
  coreOverchargeActive?: boolean;
  /** Active attack kind for barrel highlight styling */
  activeAttackKind?: string | null;
  /** Optional sector override tint */
  sectorPrimary?: string;
  isPreview?: boolean;
}

function drawPoly(ctx: CanvasRenderingContext2D, pts: readonly [number, number][]) {
  if (pts.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
}

function drawGlowCircle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha: number
) {
  if (r <= 0.5 || alpha <= 0.01) return;
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha * 0.22;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = alpha * 0.45;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = alpha * 0.85;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBevelPlate(
  ctx: CanvasRenderingContext2D,
  pts: readonly [number, number][],
  fill: string,
  stroke: string,
  highlightColor?: string,
  lineWidth = 1.2
) {
  drawPoly(ctx, pts);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.stroke();

  if (highlightColor && pts.length >= 3) {
    ctx.save();
    ctx.strokeStyle = highlightColor;
    ctx.globalAlpha = 0.42;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.lineTo(pts[1][0], pts[1][1]);
    if (pts.length >= 4) {
      ctx.lineTo(pts[2][0], pts[2][1]);
    }
    ctx.stroke();
    ctx.restore();
  }
}

function drawRivets(
  ctx: CanvasRenderingContext2D,
  coords: readonly [number, number][],
  color: string
) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.55;
  for (let i = 0; i < coords.length; i++) {
    ctx.beginPath();
    ctx.arc(coords[i][0], coords[i][1], 1.15, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// =============================================================================
// LAYER 1: Main Rear Engines & Side RCS Maneuvering Thrusters
// =============================================================================
function drawLayer1Engines(
  ctx: CanvasRenderingContext2D,
  archetype: BossVisualArchetype,
  pal: BossVisualPalette,
  time: number,
  lateralThrust: number,
  phase: 1 | 2 | 3,
  coreOvercharge: boolean
) {
  const pulse = 0.84 + Math.sin(time * 24) * 0.16;
  const boost = (phase === 3 ? 1.28 : phase === 2 ? 1.12 : 1.0) * (coreOvercharge ? 1.22 : 1.0);
  const engineColor = coreOvercharge ? '#FDE047' : pal.engine;

  const nozzles: [number, number, number][] =
    archetype === 'cyber_carrier'
      ? [
          [-34, -29, 9],
          [-20, -31, 7],
          [20, -31, 7],
          [34, -29, 9],
        ]
      : archetype === 'siege_dreadnought'
        ? [
            [-36, -24, 8],
            [-16, -28, 10],
            [16, -28, 10],
            [36, -24, 8],
          ]
        : archetype === 'phantom_cruiser'
          ? [
              [-24, -26, 7],
              [0, -32, 11],
              [24, -26, 7],
            ]
          : archetype === 'chrono_architect'
            ? [
                [-26, -26, 7],
                [0, -30, 9],
                [26, -26, 7],
              ]
            : archetype === 'bio_leviathan'
              ? [
                  [-28, -24, 8],
                  [-10, -28, 8],
                  [10, -28, 8],
                  [28, -24, 8],
                ]
              : archetype === 'cryo_citadel'
                ? [
                    [-26, -26, 8],
                    [0, -31, 10],
                    [26, -26, 8],
                  ]
                : [
                    [-32, -26, 9],
                    [-12, -31, 10],
                    [12, -31, 10],
                    [32, -26, 9],
                  ];

  for (let i = 0; i < nozzles.length; i++) {
    const [nx, ny, w] = nozzles[i];
    const len = (14 + (i % 2) * 4) * pulse * boost;

    // Nozzle metallic housing
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(nx - w * 0.55, ny - 3, w * 1.1, 6);
    ctx.strokeStyle = pal.hullLight;
    ctx.lineWidth = 1;
    ctx.strokeRect(nx - w * 0.55, ny - 3, w * 1.1, 6);

    // Outer plasma plume
    ctx.save();
    ctx.fillStyle = engineColor;
    ctx.globalAlpha = 0.28;
    drawPoly(ctx, [
      [nx - w * 0.65, ny - 2],
      [nx + w * 0.65, ny - 2],
      [nx, ny - 3 - len * 1.35],
    ]);
    ctx.fill();

    // Mid flame cone
    ctx.globalAlpha = 0.72;
    drawPoly(ctx, [
      [nx - w * 0.42, ny - 2],
      [nx + w * 0.42, ny - 2],
      [nx, ny - 2 - len],
    ]);
    ctx.fill();

    // Hot white core
    ctx.fillStyle = '#FFFFFF';
    ctx.globalAlpha = 0.92;
    drawPoly(ctx, [
      [nx - w * 0.2, ny - 2],
      [nx + w * 0.2, ny - 2],
      [nx, ny - 2 - len * 0.52],
    ]);
    ctx.fill();
    ctx.restore();
  }

  // Lateral RCS maneuvering nozzles (fire on opposite flank during horizontal thrust)
  if (Math.abs(lateralThrust) > 0.12) {
    const dir = lateralThrust > 0 ? -1 : 1; // moving right -> jet fires left (-x)
    const intensity = Math.min(1, Math.abs(lateralThrust));
    const jetLen = (12 + 12 * intensity) * (0.85 + Math.sin(time * 38) * 0.15);
    const sideX = dir * 48;
    const ys = [-12, 10];
    ctx.save();
    for (const ry of ys) {
      ctx.fillStyle = engineColor;
      ctx.globalAlpha = 0.35 * intensity;
      drawPoly(ctx, [
        [sideX, ry - 4.5],
        [sideX, ry + 4.5],
        [sideX + dir * jetLen * 1.25, ry],
      ]);
      ctx.fill();
      ctx.fillStyle = '#E0F2FE';
      ctx.globalAlpha = 0.85 * intensity;
      drawPoly(ctx, [
        [sideX, ry - 2],
        [sideX, ry + 2],
        [sideX + dir * jetLen * 0.72, ry],
      ]);
      ctx.fill();
    }
    ctx.restore();
  }
}

// =============================================================================
// LAYER 2 & 3: 7 Unique Multi-Part Flagship Silhouettes + Detailed Metallic Armor
// =============================================================================
function drawFlagshipHull(
  ctx: CanvasRenderingContext2D,
  archetype: BossVisualArchetype,
  pal: BossVisualPalette,
  time: number,
  hitFlash: boolean,
  slowed: boolean,
  phase: 1 | 2 | 3
) {
  const dark = hitFlash ? '#E2E8F0' : slowed ? '#164E63' : pal.hullDark;
  const mid = hitFlash ? '#F8FAFC' : slowed ? '#0E7490' : pal.hullMid;
  const light = hitFlash ? '#FFFFFF' : slowed ? '#67E8F9' : pal.hullLight;
  const trim = hitFlash ? '#FFFFFF' : pal.trim;
  const accent = hitFlash ? '#FFFFFF' : pal.accent;

  if (archetype === 'siege_dreadnought') {
    // 1. Осадный Дредноут — heavy armored forward wedge with 4 bastion sponsons & nose rail-pincers
    // Outer wing sponsons
    drawBevelPlate(
      ctx,
      [
        [-58, -12],
        [-38, -28],
        [-22, -26],
        [-22, 22],
        [-48, 28],
        [-62, 6],
      ],
      dark,
      trim,
      light,
      1.3
    );
    drawBevelPlate(
      ctx,
      [
        [58, -12],
        [38, -28],
        [22, -26],
        [22, 22],
        [48, 28],
        [62, 6],
      ],
      dark,
      trim,
      light,
      1.3
    );
    // Secondary beveled armor slabs on sponsons
    drawBevelPlate(
      ctx,
      [
        [-52, -6],
        [-34, -20],
        [-25, -18],
        [-25, 14],
        [-45, 19],
      ],
      mid,
      light,
      '#FFFFFF',
      1
    );
    drawBevelPlate(
      ctx,
      [
        [52, -6],
        [34, -20],
        [25, -18],
        [25, 14],
        [45, 19],
      ],
      mid,
      light,
      '#FFFFFF',
      1
    );

    // Central armored citadel prow
    drawBevelPlate(
      ctx,
      [
        [-28, -28],
        [28, -28],
        [34, 6],
        [18, 36],
        [8, 36],
        [5, 22],
        [-5, 22],
        [-8, 36],
        [-18, 36],
        [-34, 6],
      ],
      mid,
      trim,
      light,
      1.5
    );
    // Upper deck command spine
    drawBevelPlate(
      ctx,
      [
        [-16, -24],
        [16, -24],
        [22, 2],
        [10, 20],
        [-10, 20],
        [-22, 2],
      ],
      dark,
      light,
      trim,
      1.1
    );
    // Trim hazard chevrons & armor panel seams
    ctx.strokeStyle = trim;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-48, 12);
    ctx.lineTo(-28, 12);
    ctx.moveTo(48, 12);
    ctx.lineTo(28, 12);
    ctx.stroke();

    drawRivets(
      ctx,
      [
        [-44, -8],
        [-44, 6],
        [-30, -14],
        [44, -8],
        [44, 6],
        [30, -14],
        [-12, -18],
        [12, -18],
      ],
      light
    );
  } else if (archetype === 'phantom_cruiser') {
    // 2. Фантомный Крейсер — razor stealth ship with floating detached scythe wings & warp tether
    const hover = Math.sin(time * 4.2) * 2.2;

    // Energy tether beams holding detached wings
    ctx.save();
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-22, -4);
    ctx.lineTo(-34 - hover * 0.5, -2);
    ctx.moveTo(22, -4);
    ctx.lineTo(34 + hover * 0.5, -2);
    ctx.stroke();
    ctx.restore();

    // Floating detached outer scythe wings
    drawBevelPlate(
      ctx,
      [
        [-36 - hover * 0.5, -22],
        [-58 - hover, -8],
        [-64 - hover, 18],
        [-44 - hover * 0.6, 36],
        [-38 - hover * 0.5, 14],
        [-31 - hover * 0.5, -6],
      ],
      dark,
      accent,
      light,
      1.4
    );
    drawBevelPlate(
      ctx,
      [
        [36 + hover * 0.5, -22],
        [58 + hover, -8],
        [64 + hover, 18],
        [44 + hover * 0.6, 36],
        [38 + hover * 0.5, 14],
        [31 + hover * 0.5, -6],
      ],
      dark,
      accent,
      light,
      1.4
    );
    // Glowing stealth wing ribs
    ctx.strokeStyle = trim;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-42 - hover * 0.6, -12);
    ctx.lineTo(-54 - hover, 16);
    ctx.moveTo(42 + hover * 0.6, -12);
    ctx.lineTo(54 + hover, 16);
    ctx.stroke();

    // Razor central fuselage
    drawBevelPlate(
      ctx,
      [
        [0, -34],
        [24, -14],
        [28, 10],
        [10, 38],
        [0, 30],
        [-10, 38],
        [-28, 10],
        [-24, -14],
      ],
      mid,
      trim,
      '#FFFFFF',
      1.4
    );
    drawBevelPlate(
      ctx,
      [
        [0, -24],
        [15, -8],
        [14, 14],
        [0, 22],
        [-14, 14],
        [-15, -8],
      ],
      dark,
      accent,
      light,
      1.1
    );
    drawRivets(
      ctx,
      [
        [-18, -6],
        [18, -6],
        [-16, 12],
        [16, 12],
      ],
      trim
    );
  } else if (archetype === 'cyber_carrier') {
    // 3. Кибер-Авианосец — twin-fuselage catamaran with open glowing drone launch hangars
    // Connecting armored bridge deck
    drawBevelPlate(
      ctx,
      [
        [-30, -18],
        [30, -18],
        [30, 14],
        [-30, 14],
      ],
      dark,
      light,
      trim,
      1.3
    );

    // Left & Right catamaran carrier hulls
    for (const dir of [-1, 1] as const) {
      drawBevelPlate(
        ctx,
        [
          [dir * 20, -30],
          [dir * 46, -26],
          [dir * 58, -6],
          [dir * 54, 24],
          [dir * 38, 34],
          [dir * 20, 28],
        ],
        mid,
        trim,
        light,
        1.4
      );
      // Glowing open hangar launch bay strip
      const bayPulse = 0.55 + Math.sin(time * 6 + dir) * 0.3;
      ctx.save();
      ctx.fillStyle = '#040812';
      ctx.fillRect(dir > 0 ? 28 : -48, -8, 20, 30);
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.25 + bayPulse * 0.35;
      ctx.fillRect(dir > 0 ? 30 : -46, -4, 16, 24);
      // Hangar guide rails
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = pal.core;
      ctx.lineWidth = 1.2;
      for (let g = 0; g < 3; g++) {
        const gy = -1 + g * 8;
        ctx.beginPath();
        ctx.moveTo(dir > 0 ? 31 : -45, gy);
        ctx.lineTo(dir > 0 ? 45 : -31, gy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Central command tower bridge
    drawBevelPlate(
      ctx,
      [
        [-16, -24],
        [16, -24],
        [20, 4],
        [12, 20],
        [-12, 20],
        [-20, 4],
      ],
      mid,
      accent,
      '#FFFFFF',
      1.3
    );
    drawRivets(
      ctx,
      [
        [-52, -4],
        [-50, 14],
        [52, -4],
        [50, 14],
      ],
      light
    );
  } else if (archetype === 'chrono_architect') {
    // 4. Хроно-Архитектор — symmetrical orbital station with rotating platinum rings & floating prisms
    // Outer rotating platinum stabilizer ring
    ctx.save();
    ctx.rotate(time * (phase === 3 ? 1.1 : 0.65));
    ctx.strokeStyle = trim;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, 50, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // 4 orbiting chrono prisms on the ring
    for (let i = 0; i < 4; i++) {
      const a = (Math.PI / 2) * i;
      const px = Math.cos(a) * 44;
      const py = Math.sin(a) * 44;
      drawBevelPlate(
        ctx,
        [
          [px, py - 8],
          [px + 7, py],
          [px, py + 8],
          [px - 7, py],
        ],
        mid,
        accent,
        '#FFFFFF',
        1.2
      );
    }
    ctx.restore();

    // Counter-rotating inner gimbal ring
    ctx.save();
    ctx.rotate(-time * 0.95);
    ctx.strokeStyle = light;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([14, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, 31, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Central octagonal platinum citadel core hull
    drawBevelPlate(
      ctx,
      [
        [-14, -28],
        [14, -28],
        [28, -12],
        [28, 12],
        [14, 28],
        [-14, 28],
        [-28, 12],
        [-28, -12],
      ],
      dark,
      trim,
      '#FFFFFF',
      1.5
    );
    drawBevelPlate(
      ctx,
      [
        [0, -22],
        [20, 0],
        [0, 22],
        [-20, 0],
      ],
      mid,
      accent,
      trim,
      1.2
    );
  } else if (archetype === 'bio_leviathan') {
    // 5. Био-Левиафан Роя — chitin-metallic flagship with pulsing acid/crimson veins & serrated pincers
    const breathe = Math.sin(time * 4.5) * 2.2;

    // Articulated biomechanical bow mandibles/pincers
    for (const dir of [-1, 1] as const) {
      drawBevelPlate(
        ctx,
        [
          [dir * 20, 12],
          [dir * 46, 18],
          [dir * 42 - dir * breathe, 40],
          [dir * 22 - dir * breathe * 0.8, 36],
          [dir * 28, 24],
        ],
        dark,
        trim,
        accent,
        1.5
      );
      // Swept chitinous carapace fins
      drawBevelPlate(
        ctx,
        [
          [dir * 22, -24],
          [dir * 54, -14],
          [dir * 62, 10],
          [dir * 46, 22],
          [dir * 24, 10],
        ],
        mid,
        dark,
        trim,
        1.4
      );
      // Pulsing bio-veins along carapace
      ctx.save();
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.6 + Math.sin(time * 7 + dir) * 0.28;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(dir * 24, -14);
      ctx.quadraticCurveTo(dir * 42, -6, dir * 52, 8);
      ctx.moveTo(dir * 26, 2);
      ctx.quadraticCurveTo(dir * 38, 6, dir * 44, 16);
      ctx.stroke();
      ctx.restore();
    }

    // Segmented dorsal spine plates
    drawBevelPlate(
      ctx,
      [
        [-22, -28],
        [22, -28],
        [30, -4],
        [22, 24],
        [0, 32],
        [-22, 24],
        [-30, -4],
      ],
      dark,
      accent,
      light,
      1.5
    );
    for (let s = -1; s <= 1; s++) {
      const sy = s * 11 - 4;
      drawBevelPlate(
        ctx,
        [
          [-18 + Math.abs(s) * 4, sy - 5],
          [18 - Math.abs(s) * 4, sy - 5],
          [22 - Math.abs(s) * 4, sy + 5],
          [-22 + Math.abs(s) * 4, sy + 5],
        ],
        mid,
        trim,
        light,
        1
      );
    }
  } else if (archetype === 'cryo_citadel') {
    // 6. Крио-Цитадель — crystalline monolith flagship with rotating ice reflector shields
    // Rotating outer ice crystal shield segments
    ctx.save();
    ctx.rotate(time * 0.55);
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i;
      ctx.save();
      ctx.rotate(a);
      drawBevelPlate(
        ctx,
        [
          [-10, -47],
          [10, -47],
          [14, -40],
          [-14, -40],
        ],
        'rgba(56, 189, 248, 0.28)',
        '#BAE6FD',
        '#FFFFFF',
        1.2
      );
      ctx.restore();
    }
    ctx.restore();

    // Outer frost crystal wing shards
    for (const dir of [-1, 1] as const) {
      drawBevelPlate(
        ctx,
        [
          [dir * 22, -26],
          [dir * 52, -16],
          [dir * 60, 4],
          [dir * 42, 28],
          [dir * 20, 18],
        ],
        dark,
        trim,
        '#E0F2FE',
        1.4
      );
      // Crystalline facet ridge lines
      ctx.strokeStyle = '#BAE6FD';
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(dir * 22, -24);
      ctx.lineTo(dir * 44, 6);
      ctx.lineTo(dir * 42, 28);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Monolithic hexagonal crystalline core hull
    drawBevelPlate(
      ctx,
      [
        [0, -34],
        [28, -16],
        [28, 16],
        [0, 38],
        [-28, 16],
        [-28, -16],
      ],
      mid,
      '#BAE6FD',
      '#FFFFFF',
      1.6
    );
    drawBevelPlate(
      ctx,
      [
        [0, -24],
        [18, -10],
        [18, 10],
        [0, 24],
        [-18, 10],
        [-18, -10],
      ],
      dark,
      accent,
      '#E0F2FE',
      1.2
    );
  } else {
    // 7. Обсидиановый Титан — endgame dark-gold armored flagship with twin reactor & energy wings
    const wingPulse = 0.55 + Math.sin(time * 6.5) * 0.25;

    // Radiant plasma energy wings sweeping behind obsidian armor
    for (const dir of [-1, 1] as const) {
      ctx.save();
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.22 * wingPulse;
      drawPoly(ctx, [
        [dir * 26, -20],
        [dir * 70, -26],
        [dir * 64, 4],
        [dir * 48, 22],
        [dir * 24, 10],
      ]);
      ctx.fill();
      ctx.strokeStyle = trim;
      ctx.globalAlpha = 0.72 * wingPulse;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();

      // Heavy obsidian-gold armored wing pauldrons
      drawBevelPlate(
        ctx,
        [
          [dir * 22, -26],
          [dir * 56, -16],
          [dir * 52, 16],
          [dir * 34, 30],
          [dir * 20, 18],
        ],
        dark,
        trim,
        accent,
        1.6
      );
      // Gold filigree accent inlay
      ctx.strokeStyle = trim;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(dir * 28, -16);
      ctx.lineTo(dir * 48, -8);
      ctx.lineTo(dir * 44, 12);
      ctx.stroke();
    }

    // Sovereign central obsidian citadel hull
    drawBevelPlate(
      ctx,
      [
        [-22, -32],
        [22, -32],
        [32, -4],
        [22, 26],
        [0, 38],
        [-22, 26],
        [-32, -4],
      ],
      mid,
      trim,
      '#FEF08A',
      1.7
    );
    drawBevelPlate(
      ctx,
      [
        [-15, -24],
        [15, -24],
        [20, 2],
        [0, 22],
        [-20, 2],
      ],
      dark,
      accent,
      trim,
      1.3
    );
    drawRivets(
      ctx,
      [
        [-26, -12],
        [26, -12],
        [-26, 8],
        [26, 8],
        [-12, -26],
        [12, -26],
      ],
      trim
    );
  }
}

// =============================================================================
// LAYER 4: Living Reactor Core & Mechanically Opening Blast Shutters
// =============================================================================
function drawLayer4CoreAndShutters(
  ctx: CanvasRenderingContext2D,
  archetype: BossVisualArchetype,
  pal: BossVisualPalette,
  time: number,
  coreOpenAmount: number,
  coreOvercharge: boolean,
  phase: 1 | 2 | 3
) {
  const open = Math.max(0, Math.min(1, coreOpenAmount));
  const pulse = 0.85 + Math.sin(time * (coreOvercharge ? 18 : 7.5)) * 0.15;
  const coreColor = coreOvercharge ? '#FDE047' : open > 0.35 ? '#FACC15' : pal.core;
  const outerGlowColor = coreOvercharge ? '#F97316' : pal.accent;

  // Dual reactor look for Obsidian Titan, single massive reactor for others
  const cores: [number, number, number][] =
    archetype === 'obsidian_titan'
      ? [
          [-9, -2, 8.5],
          [9, -2, 8.5],
          [0, 8, 7],
        ]
      : [[0, 0, 12.5]];

  for (const [cx, cy, r] of cores) {
    // Deep reactor bay socket
    ctx.fillStyle = '#050914';
    ctx.beginPath();
    ctx.arc(cx, cy, r + 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.hullLight;
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Glowing plasma core (brighter & wider when shutters open!)
    const glowR = r * (1.25 + open * 0.95) * pulse;
    drawGlowCircle(ctx, cx, cy, glowR, outerGlowColor, 0.72 + open * 0.28);

    ctx.fillStyle = coreColor;
    ctx.beginPath();
    ctx.arc(cx, cy, r * (0.58 + open * 0.25) * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(cx, cy, r * (0.28 + open * 0.16) * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Physically sliding mechanical blast shutters over central core!
  // Closed when open=0, slide apart sideways to ±10px when open=1!
  const slide = open * 10.5;
  const shutterAlpha = 1 - open * 0.18;
  ctx.save();
  ctx.globalAlpha = shutterAlpha;
  for (const dir of [-1, 1] as const) {
    drawBevelPlate(
      ctx,
      [
        [dir * (1.5 + slide), -11],
        [dir * (13 + slide), -8],
        [dir * (14 + slide), 8],
        [dir * (1.5 + slide), 11],
      ],
      pal.hullDark,
      open > 0.2 ? '#FDE047' : pal.trim,
      pal.hullLight,
      1.15
    );
  }
  ctx.restore();

  // Overcharge / Phase 3 plasma containment ring around open core
  if (coreOvercharge || open > 0.45 || phase === 3) {
    ctx.save();
    ctx.rotate(time * (coreOvercharge ? 4.2 : 1.8));
    ctx.strokeStyle = coreOvercharge ? '#FDE047' : pal.accent;
    ctx.globalAlpha = coreOvercharge ? 0.85 : 0.48;
    ctx.lineWidth = coreOvercharge ? 2.2 : 1.4;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, 19 + open * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
}

// =============================================================================
// LAYER 5: Rotating Aiming Deck Turrets, Main Railgun & Charge/Recoil VFX
// =============================================================================
function drawLayer5Weaponry(
  ctx: CanvasRenderingContext2D,
  archetype: BossVisualArchetype,
  pal: BossVisualPalette,
  time: number,
  aimAngle: number,
  chargeProgress: number,
  weaponRecoil: number,
  activeAttackKind: string | null | undefined
) {
  const kick = weaponRecoil * 5.5;
  const charge = Math.max(0, Math.min(1, chargeProgress));
  const chargeColor =
    activeAttackKind === 'plasma_barrage' || activeAttackKind === 'cluster_barrage'
      ? '#FB923C'
      : activeAttackKind === 'sweeping_arc'
        ? '#38BDF8'
        : activeAttackKind === 'cross_beams'
          ? '#F43F5E'
          : pal.accent;

  // Twin deck turrets that physically rotate toward the Hero
  const turretMounts: [number, number][] =
    archetype === 'siege_dreadnought'
      ? [
          [-38, 4],
          [38, 4],
          [-26, -12],
          [26, -12],
        ]
      : archetype === 'cyber_carrier'
        ? [
            [-38, -16],
            [38, -16],
          ]
        : [
            [-32, 6],
            [32, 6],
          ];

  for (let i = 0; i < turretMounts.length; i++) {
    const [tx, ty] = turretMounts[i];
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(aimAngle);

    // Turret base ring
    ctx.fillStyle = pal.hullDark;
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Twin barrels recoiling backward along -X in local turret space
    const bx = 2 - kick * 0.7;
    ctx.fillStyle = pal.hullLight;
    ctx.fillRect(bx, -3.2, 11.5, 2.2);
    ctx.fillRect(bx, 1.0, 11.5, 2.2);
    ctx.fillStyle = pal.trim;
    ctx.fillRect(bx + 8.5, -3.4, 3, 2.6);
    ctx.fillRect(bx + 8.5, 0.8, 3, 2.6);

    // Charge-up glow at turret muzzle tips when charging an attack
    if (charge > 0.08) {
      drawGlowCircle(ctx, bx + 12, 0, 4 + charge * 9, chargeColor, 0.45 + charge * 0.55);
    }

    ctx.restore();
  }

  // Forward main-caliber prow railgun / emitter rails
  const railY = 22 - kick;
  ctx.save();
  ctx.fillStyle = pal.hullDark;
  ctx.strokeStyle = pal.hullLight;
  ctx.lineWidth = 1.1;
  ctx.fillRect(-7.5, railY, 3.8, 16);
  ctx.strokeRect(-7.5, railY, 3.8, 16);
  ctx.fillRect(3.7, railY, 3.8, 16);
  ctx.strokeRect(3.7, railY, 3.8, 16);

  // Energy channel between main rails
  const channelAlpha = 0.25 + charge * 0.75;
  ctx.fillStyle = charge > 0.1 ? chargeColor : pal.accent;
  ctx.globalAlpha = channelAlpha;
  ctx.fillRect(-2.8, railY + 2, 5.6, 13);

  // Main-caliber charge orb at prow muzzle
  if (charge > 0.08) {
    const r = 6 + charge * 14 + Math.sin(time * 28) * 1.6;
    drawGlowCircle(ctx, 0, railY + 17, r, chargeColor, 0.55 + charge * 0.45);
    ctx.fillStyle = '#FFFFFF';
    ctx.globalAlpha = 0.7 + charge * 0.3;
    ctx.beginPath();
    ctx.arc(0, railY + 17, 2.5 + charge * 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// =============================================================================
// LAYER 6: Phase Battle Damage (<= 66% & <= 33% HP) — Breaches, Cracks & Sparks
// =============================================================================
function drawLayer6BattleDamage(
  ctx: CanvasRenderingContext2D,
  hpRatio: number,
  time: number
) {
  if (hpRatio > 0.68) return;
  const heavy = hpRatio <= 0.35;

  ctx.save();
  // Hull breaches (dark scorch craters)
  const breaches: [number, number, number][] = heavy
    ? [
        [-28, -8, 6.2],
        [26, 6, 5.8],
        [-14, 16, 4.8],
        [18, -16, 5.4],
      ]
    : [
        [-28, -8, 5.2],
        [26, 6, 4.8],
      ];

  for (const [bx, by, br] of breaches) {
    ctx.fillStyle = '#09070C';
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();

    // Glowing molten rim
    ctx.strokeStyle = heavy ? '#F43F5E' : '#FB923C';
    ctx.globalAlpha = 0.7 + Math.sin(time * 12 + bx) * 0.25;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // Glowing crimson/molten structural fractures
  const crackPulse = 0.65 + Math.sin(time * (heavy ? 16 : 9)) * 0.3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const cracks: [number, number][][] = [
    [
      [-32, -14],
      [-24, -6],
      [-18, -2],
      [-12, 4],
    ],
    [
      [30, 12],
      [22, 4],
      [15, 6],
    ],
  ];
  if (heavy) {
    cracks.push(
      [
        [14, -22],
        [19, -12],
        [10, -4],
      ],
      [
        [-18, 22],
        [-10, 14],
        [-3, 18],
      ]
    );
  }

  for (const pts of cracks) {
    // Soft outer molten halo (no shadowBlur!)
    ctx.strokeStyle = heavy ? '#EF4444' : '#F97316';
    ctx.globalAlpha = crackPulse * 0.38;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();

    // Bright hot core crack
    ctx.strokeStyle = '#FEF08A';
    ctx.globalAlpha = crackPulse * 0.92;
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }

  // Escaping periodic sparks from damaged zones
  const sparkCount = heavy ? 5 : 2;
  for (let i = 0; i < sparkCount; i++) {
    const cycle = (time * (2.6 + i * 0.45) + i * 1.7) % 1;
    const anchor = breaches[i % breaches.length];
    const angle = i * 2.1 + Math.floor(time * 2 + i) * 1.3;
    const dist = cycle * (heavy ? 24 : 16);
    const sx = anchor[0] + Math.cos(angle) * dist;
    const sy = anchor[1] + Math.sin(angle) * dist;
    ctx.fillStyle = cycle < 0.4 ? '#FEF08A' : '#FB923C';
    ctx.globalAlpha = (1 - cycle) * 0.92;
    ctx.beginPath();
    ctx.arc(sx, sy, heavy ? 2.0 : 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Critical core thermal haze in Phase 3
  if (heavy) {
    drawGlowCircle(
      ctx,
      0,
      0,
      26 + Math.sin(time * 14) * 4,
      '#EF4444',
      0.28 + Math.sin(time * 14) * 0.1
    );
  }

  ctx.restore();
}

// =============================================================================
// MAIN EXPORT: Unified 6-Layer Boss Flagship Renderer
// =============================================================================
export function drawBossFlagship(ctx: CanvasRenderingContext2D, params: BossRenderParams) {
  const {
    type,
    time,
    hpRatio = 1,
    bossPhase = 1,
    omega = false,
    hitFlash = false,
    slowed = false,
    locked = false,
    bankAngle = 0,
    lateralThrust = 0,
    aimTargetDx = 0,
    aimTargetDy = 260,
    coreOpenAmount = 0,
    chargeProgress = 0,
    weaponRecoil = 0,
    coreOverchargeActive = false,
    activeAttackKind = null,
    isPreview = false,
  } = params;

  const profile = getBossOverhaulProfile(type);
  const pal = profile.palette;
  const aimAngle = Math.atan2(aimTargetDy, aimTargetDx);

  ctx.save();
  if (locked) {
    ctx.globalAlpha = 0.55;
  }

  // Subtle roll/bank tilt during horizontal maneuvers (±6° max)
  if (Math.abs(bankAngle) > 0.001 && !isPreview) {
    ctx.rotate(Math.max(-0.11, Math.min(0.11, bankAngle)));
  }

  const s = profile.scale;
  if (s !== 1) {
    ctx.scale(s, s);
  }

  // Omega golden halo behind Act II–IV Omega flagships (zero shadowBlur)
  if (omega && !locked) {
    drawGlowCircle(ctx, 0, 0, 56, '#FACC15', 0.36);
    ctx.save();
    ctx.rotate(-time * 0.85);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Layer 1: Rear engines + lateral RCS jets
  drawLayer1Engines(
    ctx,
    profile.archetype,
    pal,
    time,
    lateralThrust,
    bossPhase,
    coreOverchargeActive
  );

  // Layer 2 & 3: Multi-part flagship silhouette + detailed beveled metallic armor
  drawFlagshipHull(ctx, profile.archetype, pal, time, hitFlash, slowed, bossPhase);

  // Layer 4: Pulsing reactor core & mechanically opening blast shutters
  drawLayer4CoreAndShutters(
    ctx,
    profile.archetype,
    pal,
    time,
    coreOpenAmount,
    coreOverchargeActive,
    bossPhase
  );

  // Layer 5: Rotating aiming deck turrets + prow railgun + charge & recoil
  drawLayer5Weaponry(
    ctx,
    profile.archetype,
    pal,
    time,
    aimAngle,
    chargeProgress,
    weaponRecoil,
    activeAttackKind
  );

  // Layer 6: Battle damage (<= 66% & <= 33% HP)
  if (!isPreview) {
    drawLayer6BattleDamage(ctx, hpRatio, time);
  }

  // Omega golden crest crown at stern
  if (omega && !locked) {
    ctx.fillStyle = '#FDE047';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.1;
    drawPoly(ctx, [
      [-11, -37],
      [-7, -47],
      [0, -40],
      [7, -47],
      [11, -37],
    ]);
    ctx.fill();
    ctx.stroke();
  }

  // Signature boss crown / dorsal ornament attachments (distinct silhouettes for landmark bosses & S100 Apex)
  if (!locked) {
    if (type === 'boss_eternity_apex') {
      // Unique S100 Final Boss Crown: rotating golden halo arcs + 6 radiant apex spires
      ctx.save();
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2.2;
      for (let k = 0; k < 3; k++) {
        const a0 = time * 1.1 + (k * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(0, -4, 48, a0, a0 + Math.PI * 0.42);
        ctx.stroke();
      }
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      for (let s = 0; s < 6; s++) {
        const a = -time * 0.65 + (s * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 40, -4 + Math.sin(a) * 40);
        ctx.lineTo(Math.cos(a) * 53, -4 + Math.sin(a) * 53);
        ctx.stroke();
      }
      ctx.restore();
    } else if (
      type === 'boss_arsenal' ||
      type === 'boss_megaconveyor' ||
      type === 'boss_vulcan' ||
      type === 'boss_stardevourer' ||
      type === 'boss_nexus_abs' ||
      type === 'boss_beyond_absolute'
    ) {
      ctx.save();
      ctx.strokeStyle = type === 'boss_vulcan' || type === 'boss_stardevourer' ? '#FDBA74' : '#FDE047';
      ctx.lineWidth = 1.8;
      // Twin signature dorsal antennae / crest blades
      for (const s of [-1, 1] as const) {
        ctx.beginPath();
        ctx.moveTo(s * 24, -26);
        ctx.lineTo(s * 34, -40);
        ctx.lineTo(s * 28, -20);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  ctx.restore();
}

// =============================================================================
// DPR-Aware Preview Renderer for Archive / Briefing Thumbnails
// =============================================================================
export function renderBossFlagshipPreview(
  canvas: HTMLCanvasElement,
  type: EnemyType,
  size: number,
  opts?: { locked?: boolean; omega?: boolean; time?: number; bossPhase?: 1 | 2 | 3 }
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  canvas.width = Math.round(size * dpr);
  canvas.height = Math.round(size * dpr);

  const locked = Boolean(opts?.locked);
  const time = opts?.time ?? 0.85;

  ctx.save();
  ctx.scale((size * dpr) / 64, (size * dpr) / 64);
  ctx.clearRect(0, 0, 64, 64);

  // Tactical dark card background
  ctx.fillStyle = '#0B1120';
  ctx.beginPath();
  ctx.roundRect(1, 1, 62, 62, 10);
  ctx.fill();

  // Subtle radar crosshair
  ctx.strokeStyle = locked ? 'rgba(148,163,184,0.05)' : 'rgba(148,163,184,0.09)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(32, 6);
  ctx.lineTo(32, 58);
  ctx.moveTo(6, 32);
  ctx.lineTo(58, 32);
  ctx.stroke();

  // Card border
  ctx.strokeStyle = locked ? 'rgba(148,163,184,0.12)' : 'rgba(148,163,184,0.24)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(1, 1, 62, 62, 10);
  ctx.stroke();

  // Centered scaled 6-layer Boss flagship
  ctx.save();
  ctx.translate(32, 33);
  ctx.scale(0.45, 0.45);
  const bossPhase = opts?.bossPhase ?? 1;
  drawBossFlagship(ctx, {
    type,
    time,
    hpRatio: bossPhase === 3 ? 0.25 : bossPhase === 2 ? 0.56 : 1,
    bossPhase,
    omega: opts?.omega,
    locked,
    coreOpenAmount: bossPhase === 3 ? 1 : bossPhase === 2 ? 0.65 : 0.25,
    coreOverchargeActive: bossPhase === 3,
    isPreview: true,
  });
  ctx.restore();

  ctx.restore();
}

// =============================================================================
// SPECIAL BOSS ABILITY VISUAL HELPERS (Zero shadowBlur)
// =============================================================================

/** Renders ghost dash afterimage ribbon when Boss performs `boss_evade_dash`. */
export function drawBossEvadeTrail(
  ctx: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  accent: string,
  alpha: number
) {
  if (alpha <= 0.02) return;
  ctx.save();
  const grad = ctx.createLinearGradient(fromX, fromY, toX, toY);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.55, accent);
  grad.addColorStop(1, '#FFFFFF');
  ctx.globalAlpha = alpha * 0.34;
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(fromX, fromY - 22);
  ctx.lineTo(toX, toY - 30);
  ctx.lineTo(toX, toY + 30);
  ctx.lineTo(fromX, fromY + 22);
  ctx.closePath();
  ctx.fill();

  // Ghost silhouette contour at departure coordinates
  ctx.globalAlpha = alpha * 0.42;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.ellipse(fromX, fromY, 34, 24, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

/** Renders shimmering hologram decoy left behind by `phase_blink`. */
export function drawBossHologramDecoy(
  ctx: CanvasRenderingContext2D,
  type: EnemyType,
  x: number,
  y: number,
  time: number,
  remainingRatio: number
) {
  const flicker = 0.26 + Math.sin(time * 36) * 0.1 + remainingRatio * 0.18;
  ctx.save();
  ctx.translate(x + Math.sin(time * 52) * 1.8, y);
  ctx.globalAlpha = Math.max(0.14, Math.min(0.58, flicker));
  drawBossFlagship(ctx, {
    type,
    time,
    hpRatio: 1,
    bossPhase: 1,
    slowed: true,
    isPreview: true,
  });

  // Holographic scanline frame & decoy label
  ctx.globalAlpha = 0.65;
  ctx.strokeStyle = '#67E8F9';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
  ctx.fillRect(-44, 33, 88, 16);
  ctx.font = '700 10.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#A5F3FC';
  ctx.fillText('ГОЛОГРАММА', 0, 44.5);
  ctx.restore();
}

/** Renders breakable orbiting energy shield satellite (`orbit_shields`). */
export function drawBossOrbitShield(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angleToBoss: number,
  hp: number,
  maxHp: number,
  hitFlash: number,
  accent: string
) {
  const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
  ctx.save();
  ctx.translate(x, y);

  // Outer translucent energy halo
  drawGlowCircle(ctx, 0, 0, 18, hitFlash > 0 ? '#FFFFFF' : '#38BDF8', 0.55);

  ctx.save();
  ctx.rotate(angleToBoss + Math.PI / 2);
  // Curved shield emitter plate
  drawBevelPlate(
    ctx,
    [
      [-14, -5],
      [0, -9],
      [14, -5],
      [11, 5],
      [-11, 5],
    ],
    hitFlash > 0 ? '#FFFFFF' : '#0F2540',
    hitFlash > 0 ? '#FFFFFF' : '#38BDF8',
    '#BAE6FD',
    1.6
  );
  // Core emitter pip
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(0, -1, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Mini HP bar above satellite
  ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
  ctx.fillRect(-13, -17, 26, 3.5);
  ctx.fillStyle = ratio > 0.45 ? '#38BDF8' : '#FB923C';
  ctx.fillRect(-13, -17, 26 * ratio, 3.5);
  ctx.restore();
}

/** Renders translucent combat twin drone (`holo_twin`, Phase 2–3). */
export function drawBossHoloTwin(
  ctx: CanvasRenderingContext2D,
  type: EnemyType,
  x: number,
  y: number,
  hp: number,
  maxHp: number,
  hitFlash: number,
  time: number
) {
  const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
  ctx.save();
  ctx.translate(x, y);

  // Cyan/magenta holo aura ring
  ctx.strokeStyle = '#E879F9';
  ctx.globalAlpha = 0.52 + Math.sin(time * 12) * 0.2;
  ctx.lineWidth = 1.8;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.arc(0, 0, 32, time * 2, time * 2 + Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Scaled translucent boss clone
  ctx.save();
  ctx.scale(0.62, 0.62);
  ctx.globalAlpha = hitFlash > 0 ? 0.95 : 0.68;
  drawBossFlagship(ctx, {
    type,
    time,
    hpRatio: 1,
    bossPhase: 2,
    hitFlash: hitFlash > 0,
    isPreview: true,
  });
  ctx.restore();

  // Compact Twin HP bar + label
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(2, 6, 23, 0.88)';
  ctx.fillRect(-26, -34, 52, 5);
  ctx.fillStyle = '#E879F9';
  ctx.fillRect(-26, -34, 52 * ratio, 5);
  ctx.strokeStyle = 'rgba(232, 121, 249, 0.6)';
  ctx.lineWidth = 0.8;
  ctx.strokeRect(-26, -34, 52, 5);

  ctx.font = '700 7.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#F5D0FE';
  ctx.fillText('ДВОЙНИК', 0, -37);
  ctx.restore();
}
