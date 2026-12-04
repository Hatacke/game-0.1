import { GridStructureId } from '../types/game';

export type RenderableStructureId =
  | GridStructureId
  | 'energy_gate'
  | 'plasma_mine'
  | 'grav_mine'
  | 'energy_storage'
  | 'trade_terminal'
  | 'orbital_lift'
  | 'repair_dock'
  | 'seismic_generator'
  | 'interceptor_station';

export interface BaseConstructionRenderState {
  progress: number; // 0..1
  remainingSec: number;
  isNewBuild: boolean;
  targetLevel: number;
}

export interface BaseStructureRenderOptions {
  defId: RenderableStructureId;
  x: number;
  y: number;
  w: number;
  h: number;
  level: number;
  time: number;
  specId?: 'a' | 'b';
  overclocked?: boolean;
  selected?: boolean;
  aimAngle?: number;
  hitFlash?: number;
  hasShield?: boolean;
  trapTriggered?: boolean;
  wallNeighbors?: {
    up?: boolean;
    down?: boolean;
    left?: boolean;
    right?: boolean;
  };
  compact?: boolean;
  defenseMode?: boolean;
  muzzleFlash?: number;
  fillRatio?: number;
  construction?: BaseConstructionRenderState | null;
  completionFlash?: number;
}

export interface BaseOutpostTerrainOptions {
  gridSize: number;
  cellPx: number;
  bounds: { min: number; max: number };
  time: number;
  showSharpGrid?: boolean;
  isCombat?: boolean;
}

export type VisualRole = 'economy' | 'defense' | 'tech';

export function getVisualRole(defId: RenderableStructureId): VisualRole {
  switch (defId) {
    case 'alloy_factory':
    case 'plasma_synthesizer':
    case 'nano_incubator':
    case 'alloy_storage':
    case 'plasma_storage':
    case 'nanite_bunker':
    case 'expedition_hangar':
    case 'consumables_workshop':
    case 'repair_dock':
    case 'orbital_lift':
    case 'trade_terminal':
      return 'economy';
    case 'command_center':
    case 'turret_perimeter':
    case 'laser_tower':
    case 'mortar_battery':
    case 'dome_generator':
    case 'cryo_tower':
    case 'tesla_coil':
    case 'rail_tower':
    case 'flame_bunker':
    case 'inferno_emitter':
    case 'overclock_tower':
    case 'early_warning_radar':
    case 'seismic_generator':
    case 'interceptor_station':
    case 'hero_post_titan':
    case 'hero_post_valkyrie':
    case 'hero_post_nova':
      return 'defense';
    default:
      return 'tech';
  }
}

export function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function drawPolygon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  sides: number,
  rotation = 0
) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = rotation + (Math.PI * 2 * i) / sides;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function drawRadialBloom(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  inner: string,
  outer: string,
  alpha = 1
) {
  if (r <= 0.5 || alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0, inner);
  g.addColorStop(0.55, outer);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ============================================================================
// LAYER 1: DROP SHADOW + BEVELED CONCRETE/STEEL FOUNDATION SLAB
// ============================================================================

export function draw25DFoundation(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  accentColor: string,
  flash: boolean,
  isCircular = false
) {
  const pad = Math.max(1.5, u * 0.045);
  const fx = x + pad;
  const fy = y + pad;
  const fw = w - pad * 2;
  const fh = h - pad * 2;
  const shX = Math.max(2, u * 0.065);
  const shY = Math.max(3, u * 0.105);
  const lipH = Math.max(2.2, u * 0.055);
  const rad = Math.max(3, u * 0.09);

  if (isCircular) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const r = Math.min(fw, fh) * 0.49;

    // Soft offset drop shadow
    ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
    ctx.beginPath();
    ctx.ellipse(cx + shX * 0.85, cy + shY * 0.9, r * 1.02, r * 0.96, 0, 0, Math.PI * 2);
    ctx.fill();

    // Concrete foundation rim (south thickness)
    ctx.fillStyle = '#0D1321';
    ctx.beginPath();
    ctx.arc(cx, cy + lipH * 0.75, r, 0, Math.PI * 2);
    ctx.fill();

    // Top steel foundation pad
    const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    g.addColorStop(0, flash ? '#FFFFFF' : '#2C3A4F');
    g.addColorStop(0.55, flash ? '#FFFFFF' : '#1E293B');
    g.addColorStop(1, flash ? '#FFFFFF' : '#131C2D');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 4 bolted corner lugs
    ctx.fillStyle = '#64748B';
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r * 0.86, cy + Math.sin(a) * r * 0.86, Math.max(1.2, u * 0.032), 0, Math.PI * 2);
      ctx.fill();
    }
    return { fx, fy, fw, fh };
  }

  // Soft cast drop shadow down-right
  ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
  roundRectPath(ctx, fx + shX, fy + shY, fw, fh, rad);
  ctx.fill();

  // Foundation south bevel thickness
  ctx.fillStyle = '#0B111E';
  roundRectPath(ctx, fx, fy + lipH, fw, fh, rad);
  ctx.fill();

  // Foundation top concrete-steel slab
  const slabGrad = ctx.createLinearGradient(fx, fy, fx + fw * 0.3, fy + fh);
  slabGrad.addColorStop(0, flash ? '#FFFFFF' : '#2E3B50');
  slabGrad.addColorStop(0.5, flash ? '#FFFFFF' : '#1F293B');
  slabGrad.addColorStop(1, flash ? '#FFFFFF' : '#141D2E');
  ctx.fillStyle = slabGrad;
  roundRectPath(ctx, fx, fy, fw, fh, rad);
  ctx.fill();

  // Crisp bevel outline & top specular edge
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.30)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(241, 245, 249, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(fx + rad, fy + 0.8);
  ctx.lineTo(fx + fw - rad, fy + 0.8);
  ctx.stroke();

  // Subtle corner rivets/bolts
  const boltOff = Math.max(3, u * 0.085);
  const boltR = Math.max(1.0, u * 0.024);
  ctx.fillStyle = '#64748B';
  for (const [bx, by] of [
    [fx + boltOff, fy + boltOff],
    [fx + fw - boltOff, fy + boltOff],
    [fx + boltOff, fy + fh - boltOff],
    [fx + fw - boltOff, fy + fh - boltOff],
  ]) {
    ctx.beginPath();
    ctx.arc(bx, by, boltR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle role accent technical corner ticks (restrained 5% accent rule)
  const tick = Math.max(2.5, u * 0.085);
  ctx.strokeStyle = accentColor;
  ctx.globalAlpha *= 0.28;
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(fx + 2, fy + tick);
  ctx.lineTo(fx + 2, fy + 2);
  ctx.lineTo(fx + tick, fy + 2);
  ctx.moveTo(fx + fw - tick, fy + 2);
  ctx.lineTo(fx + fw - 2, fy + 2);
  ctx.lineTo(fx + fw - 2, fy + tick);
  ctx.stroke();
  ctx.globalAlpha = 1;

  return { fx, fy, fw, fh };
}

// ============================================================================
// LAYERS 2 & 3: VOLUMETRIC 2.5D BOX (VISIBLE DARK SOUTH WALL + LIT ROOF SLAB)
// ============================================================================

export interface VolumeBoxColors {
  roofTop: string;
  roofMid: string;
  roofBot: string;
  wallTop: string;
  wallBot: string;
  rim?: string;
  accent?: string;
}

export function draw25DVolumeBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  wallH: number,
  colors: VolumeBoxColors,
  flash: boolean,
  opts?: {
    radius?: number;
    ribs?: number;
    windows?: { count: number; color: string };
    gate?: { widthRatio: number; color: string; glow?: string };
    castShadow?: boolean;
  }
) {
  const rad = Math.min(opts?.radius ?? 3, w * 0.25, h * 0.25);
  const roofH = Math.max(4, h - wallH);
  const wallY = y + roofH;

  if (opts?.castShadow) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.48)';
    roundRectPath(ctx, x + wallH * 0.25, y + wallH * 0.45, w, h, rad);
    ctx.fill();
  }

  // LAYER 2: Visible South-Facing Vertical Wall (~20% darker shaded steel)
  const wallGrad = ctx.createLinearGradient(x, wallY, x, y + h);
  wallGrad.addColorStop(0, flash ? '#E2E8F0' : colors.wallTop);
  wallGrad.addColorStop(1, flash ? '#CBD5E1' : colors.wallBot);
  ctx.fillStyle = wallGrad;
  roundRectPath(ctx, x, wallY - rad, w, wallH + rad, rad);
  ctx.fill();

  ctx.strokeStyle = 'rgba(2, 6, 23, 0.8)';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // Under-eave occlusion shadow directly beneath roof lip
  ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
  ctx.fillRect(x + 1, wallY, w - 2, Math.min(3, wallH * 0.28));

  // Structural vertical stiffening ribs on south wall
  const ribCount = opts?.ribs ?? 3;
  if (ribCount > 0 && wallH >= 4) {
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.lineWidth = 1.1;
    for (let i = 1; i <= ribCount; i++) {
      const rx = x + (w * i) / (ribCount + 1);
      ctx.beginPath();
      ctx.moveTo(rx, wallY + 1);
      ctx.lineTo(rx, y + h - 1);
      ctx.stroke();
    }
  }

  // Illuminated windows on south facade
  if (opts?.windows && wallH >= 5) {
    const { count, color } = opts.windows;
    const winW = Math.max(2.2, (w * 0.56) / Math.max(1, count * 1.45));
    const winH = Math.max(1.8, wallH * 0.34);
    const gap = (w * 0.72 - count * winW) / Math.max(1, count - 1 || 1);
    const startX = count === 1 ? x + (w - winW) / 2 : x + w * 0.14;
    const wy = wallY + (wallH - winH) * 0.52;
    ctx.fillStyle = color;
    for (let i = 0; i < count; i++) {
      ctx.fillRect(startX + i * (winW + gap), wy, winW, winH);
    }
  }

  // Armored gate / bay door on south wall
  if (opts?.gate && wallH >= 5) {
    const gw = w * opts.gate.widthRatio;
    const gh = wallH * 0.72;
    const gx = x + (w - gw) / 2;
    const gy = y + h - gh;
    ctx.fillStyle = opts.gate.color;
    ctx.fillRect(gx, gy, gw, gh);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(gx, gy, gw, gh);
    if (opts.gate.glow) {
      ctx.fillStyle = opts.gate.glow;
      ctx.fillRect(gx + 1.5, gy + 1.2, gw - 3, Math.max(1.2, gh * 0.2));
    }
  }

  // LAYER 3: Elevated Roof Surface with directional lighting & specular highlight
  const roofGrad = ctx.createLinearGradient(x, y, x + w * 0.25, y + roofH);
  roofGrad.addColorStop(0, flash ? '#FFFFFF' : colors.roofTop);
  roofGrad.addColorStop(0.55, flash ? '#FFFFFF' : colors.roofMid);
  roofGrad.addColorStop(1, flash ? '#FFFFFF' : colors.roofBot);
  ctx.fillStyle = roofGrad;
  roundRectPath(ctx, x, y, w, roofH, rad);
  ctx.fill();

  ctx.strokeStyle = colors.rim ?? 'rgba(148, 163, 184, 0.36)';
  ctx.lineWidth = 0.95;
  ctx.stroke();

  // Sharp top-edge specular light reflection
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + rad, y + 0.9);
  ctx.lineTo(x + w - rad, y + 0.9);
  ctx.stroke();

  // Crisp south roof overhang edge line separating roof from wall
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.14)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(x + rad, wallY - 0.5);
  ctx.lineTo(x + w - rad, wallY - 0.5);
  ctx.stroke();

  return { rx: x, ry: y, rw: w, rh: roofH, wallY };
}

// ============================================================================
// 2.5D EXTRUDED CYLINDER / TANK / DRUM
// ============================================================================

export function draw25DCylinder(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  cylH: number,
  colors: {
    wallLeft: string;
    wallMid: string;
    wallRight: string;
    topLight: string;
    topDark: string;
    rim: string;
  },
  flash: boolean
) {
  const topY = cy - cylH * 0.5;
  const botY = cy + cylH * 0.5;

  // Cast shadow
  ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
  ctx.beginPath();
  ctx.ellipse(cx + cylH * 0.18, botY + cylH * 0.16, rx * 1.03, ry * 0.98, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cylindrical wall body (shaded curved front)
  const wGrad = ctx.createLinearGradient(cx - rx, topY, cx + rx, topY);
  wGrad.addColorStop(0, flash ? '#E2E8F0' : colors.wallLeft);
  wGrad.addColorStop(0.32, flash ? '#FFFFFF' : colors.wallMid);
  wGrad.addColorStop(0.75, flash ? '#CBD5E1' : colors.wallRight);
  wGrad.addColorStop(1, flash ? '#94A3B8' : colors.wallLeft);
  ctx.fillStyle = wGrad;
  ctx.beginPath();
  ctx.ellipse(cx, botY, rx, ry, 0, 0, Math.PI);
  ctx.lineTo(cx - rx, topY);
  ctx.ellipse(cx, topY, rx, ry, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(2, 6, 23, 0.72)';
  ctx.lineWidth = 0.85;
  ctx.stroke();

  // Top elliptical cap
  const tGrad = ctx.createLinearGradient(cx - rx, topY - ry, cx + rx, topY + ry);
  tGrad.addColorStop(0, flash ? '#FFFFFF' : colors.topLight);
  tGrad.addColorStop(1, flash ? '#FFFFFF' : colors.topDark);
  ctx.fillStyle = tGrad;
  ctx.beginPath();
  ctx.ellipse(cx, topY, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = colors.rim;
  ctx.lineWidth = 0.95;
  ctx.stroke();

  return { topY, botY };
}

// ============================================================================
// 2.5D OCTAGONAL ARMORED BUNKER PEDESTAL (FOR TURRETS)
// ============================================================================

export function draw25DOctagonPedestal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  wallH: number,
  accent: string,
  flash: boolean,
  sides = 8
) {
  const rot = sides === 8 ? Math.PI / 8 : Math.PI / 6;
  const topCy = cy - wallH * 0.45;
  const botCy = cy + wallH * 0.55;

  // Drop shadow
  ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
  drawPolygon(ctx, cx + wallH * 0.35, botCy + wallH * 0.38, r * 1.04, sides, rot);
  ctx.fill();

  // Extruded lower dark steel wall of bunker
  ctx.fillStyle = flash ? '#CBD5E1' : '#111A2B';
  ctx.strokeStyle = '#070B14';
  ctx.lineWidth = 1;
  drawPolygon(ctx, cx, botCy, r, sides, rot);
  ctx.fill();
  ctx.stroke();

  // Vertical wall fill connecting top and bottom silhouette
  ctx.fillStyle = flash ? '#CBD5E1' : '#152036';
  ctx.fillRect(cx - r * 0.92, topCy, r * 1.84, botCy - topCy);

  // Subtle vertical bunker ribs on south wall
  ctx.strokeStyle = 'rgba(2, 6, 23, 0.65)';
  ctx.lineWidth = 1.1;
  for (const frac of [-0.42, 0, 0.42]) {
    ctx.beginPath();
    ctx.moveTo(cx + r * frac, topCy + r * 0.55);
    ctx.lineTo(cx + r * frac, botCy + r * 0.9);
    ctx.stroke();
  }

  // Top armored deck (unified dark gunmetal concrete-steel)
  const topGrad = ctx.createLinearGradient(cx - r, topCy - r, cx + r, topCy + r);
  topGrad.addColorStop(0, flash ? '#FFFFFF' : '#334155');
  topGrad.addColorStop(0.5, flash ? '#FFFFFF' : '#243042');
  topGrad.addColorStop(1, flash ? '#FFFFFF' : '#161F2E');
  ctx.fillStyle = topGrad;
  drawPolygon(ctx, cx, topCy, r, sides, rot);
  ctx.fill();

  // Neutral steel bevel rim (replaces loud neon outline on every turret)
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Inner recessed turret ring
  ctx.fillStyle = '#0D1420';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(cx, topCy, r * 0.68, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Small restrained 5% functional role stripe on front south bevel
  ctx.fillStyle = accent;
  ctx.globalAlpha *= 0.65;
  ctx.fillRect(cx - r * 0.26, botCy + r * 0.52, r * 0.52, Math.max(1.5, wallH * 0.22));
  ctx.globalAlpha = 1;

  return { topCy, botCy };
}

// ============================================================================
// LAYER 5: LIVING MICRO-ANIMATIONS (BEACONS, SMOKE, LEVEL BADGE)
// ============================================================================

export function drawAviationBeacon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  time: number,
  phase = 0
) {
  const pulse = 0.3 + 0.7 * Math.pow(0.5 + 0.5 * Math.sin(time * 3.2 + phase), 3);
  ctx.fillStyle = color;
  ctx.globalAlpha *= 0.35 + pulse * 0.45;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(1.1, r * 0.82), 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

export function drawSmokePuffs(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  u: number,
  time: number,
  seed: number
) {
  for (let i = 0; i < 3; i++) {
    const p = (time * 0.42 + seed + i / 3) % 1;
    const px = x + p * u * 0.18 + Math.sin(time * 2.2 + i * 2) * u * 0.025;
    const py = y - p * u * 0.34;
    const pr = u * (0.04 + p * 0.095);
    const alpha = Math.sin(p * Math.PI) * 0.34;
    if (alpha <= 0.02) continue;
    ctx.fillStyle = `rgba(203, 213, 225, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawTinyLevelBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  level: number,
  role: VisualRole,
  tier: 1 | 2 | 3
) {
  const label = `Ур.${level}`;
  const fontSize = Math.max(7, Math.min(9.5, Math.round(u * 0.21)));
  const tagH = Math.max(10.5, fontSize + 3.5);
  const tagW = Math.max(tagH * 1.9, label.length * fontSize * 0.62 + 6);
  const tx = x + w - tagW - 1.5;
  const ty = y + h - tagH - 1.5;

  ctx.fillStyle = 'rgba(6, 10, 20, 0.90)';
  roundRectPath(ctx, tx, ty, tagW, tagH, 3);
  ctx.fill();

  ctx.strokeStyle =
    tier === 3
      ? '#FACC15'
      : role === 'economy'
        ? 'rgba(245, 158, 11, 0.72)'
        : role === 'defense'
          ? 'rgba(56, 189, 248, 0.75)'
          : 'rgba(192, 132, 252, 0.75)';
  ctx.lineWidth = 0.85;
  ctx.stroke();

  ctx.fillStyle = tier === 3 ? '#FEF08A' : '#F1F5F9';
  ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, tx + tagW / 2, ty + tagH / 2 + 0.4);
}

// ============================================================================
// BASE TERRITORY & ATMOSPHERE (DARK GRAPHITE PLATES + RADIAL LIGHT + CLEAN GRID)
// ============================================================================

export function drawBaseOutpostTerrain(
  ctx: CanvasRenderingContext2D,
  opts: BaseOutpostTerrainOptions
) {
  const { gridSize, cellPx, bounds, time, showSharpGrid = false, isCombat = false } = opts;
  const worldPx = gridSize * cellPx;
  const minPx = bounds.min * cellPx;
  const maxPx = (bounds.max + 1) * cellPx;
  const unlockedPx = maxPx - minPx;
  const centerPx = (minPx + maxPx) / 2;

  ctx.save();

  // 1. Deep outer basalt perimeter deck
  ctx.fillStyle = isCombat ? '#050811' : '#060A13';
  ctx.fillRect(0, 0, worldPx, worldPx);

  // Outer structural basalt plates (outside unlocked perimeter)
  const blockPx = cellPx * 2;
  for (let by = 0; by < gridSize; by += 2) {
    for (let bx = 0; bx < gridSize; bx += 2) {
      const inside =
        bx >= bounds.min && bx <= bounds.max && by >= bounds.min && by <= bounds.max;
      if (inside) continue;
      const hash = ((bx * 73856093) ^ (by * 19349663)) & 255;
      const x0 = bx * cellPx;
      const y0 = by * cellPx;
      if (hash % 3 === 0) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.5)';
        ctx.fillRect(x0 + 2, y0 + 2, blockPx - 4, blockPx - 4);
      } else if (hash % 5 === 0) {
        ctx.fillStyle = 'rgba(30, 41, 59, 0.22)';
        ctx.fillRect(x0 + 3, y0 + 3, blockPx - 6, blockPx - 6);
      }
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x0 + 0.5, y0 + 0.5, blockPx - 1, blockPx - 1);
    }
  }

  // 2. Unlocked outpost matte concrete-basalt armor deck (low-contrast military slate)
  const deckGrad = ctx.createRadialGradient(
    centerPx,
    centerPx,
    unlockedPx * 0.08,
    centerPx,
    centerPx,
    unlockedPx * 0.75
  );
  deckGrad.addColorStop(0, isCombat ? '#121925' : '#151D2B');
  deckGrad.addColorStop(0.6, isCombat ? '#0D131E' : '#101722');
  deckGrad.addColorStop(1, isCombat ? '#080C14' : '#0A0F18');
  ctx.fillStyle = deckGrad;
  ctx.fillRect(minPx, minPx, unlockedPx, unlockedPx);

  // Subtle 2x2 matte concrete armor slab texture + faint seams
  for (let gy = bounds.min; gy <= bounds.max; gy += 2) {
    for (let gx = bounds.min; gx <= bounds.max; gx += 2) {
      const pw = Math.min(2, bounds.max - gx + 1) * cellPx;
      const ph = Math.min(2, bounds.max - gy + 1) * cellPx;
      const x0 = gx * cellPx;
      const y0 = gy * cellPx;
      const checker = ((gx + gy) >> 1) & 1;

      ctx.fillStyle = checker ? 'rgba(255, 255, 255, 0.014)' : 'rgba(2, 6, 23, 0.12)';
      ctx.fillRect(x0 + 1, y0 + 1, pw - 2, ph - 2);

      // Faint concrete plate seam
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.05)';
      ctx.lineWidth = 0.85;
      ctx.strokeRect(x0 + 0.5, y0 + 0.5, pw - 1, ph - 1);
    }
  }

  // Subtle matte concrete service roads (North, South, East, West) leading to HQ — no neon lines
  const roadW = cellPx * 1.25;
  ctx.fillStyle = 'rgba(30, 41, 59, 0.22)';
  ctx.fillRect(centerPx - roadW / 2, minPx + 6, roadW, unlockedPx - 12);
  ctx.fillRect(minPx + 6, centerPx - roadW / 2, unlockedPx - 12, roadW);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 9]);
  ctx.beginPath();
  ctx.moveTo(centerPx, minPx + 10);
  ctx.lineTo(centerPx, maxPx - 10);
  ctx.moveTo(minPx + 10, centerPx);
  ctx.lineTo(maxPx - 10, centerPx);
  ctx.stroke();
  ctx.setLineDash([]);

  // 3. ULTRA-CLEAN GRID (barely visible in normal view; crisp in placement/move mode)
  ctx.strokeStyle = showSharpGrid
    ? 'rgba(148, 163, 184, 0.28)'
    : 'rgba(148, 163, 184, 0.045)';
  ctx.lineWidth = showSharpGrid ? 1 : 0.75;
  ctx.beginPath();
  for (let i = bounds.min; i <= bounds.max + 1; i++) {
    const p = i * cellPx + 0.5;
    ctx.moveTo(p, minPx);
    ctx.lineTo(p, maxPx);
    ctx.moveTo(minPx, p);
    ctx.lineTo(maxPx, p);
  }
  ctx.stroke();

  if (showSharpGrid) {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.34)';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    for (let i = bounds.min; i <= bounds.max + 1; i += 2) {
      const p = i * cellPx + 0.5;
      ctx.moveTo(p, minPx);
      ctx.lineTo(p, maxPx);
      ctx.moveTo(minPx, p);
      ctx.lineTo(maxPx, p);
    }
    ctx.stroke();
  }

  // 4. Restrained steel perimeter frame + muted corner brackets (no blinking neon beacons)
  ctx.strokeStyle = showSharpGrid ? 'rgba(148, 163, 184, 0.55)' : 'rgba(100, 116, 139, 0.35)';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(minPx + 1, minPx + 1, unlockedPx - 2, unlockedPx - 2);

  const bracket = Math.min(20, cellPx * 0.8);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
  ctx.lineWidth = 2;
  for (const [cx, cy, dx, dy] of [
    [minPx, minPx, 1, 1],
    [maxPx, minPx, -1, 1],
    [minPx, maxPx, 1, -1],
    [maxPx, maxPx, -1, -1],
  ]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * bracket, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * bracket);
    ctx.stroke();
  }
  void time;

  ctx.restore();
}

// ============================================================================
// ECONOMY, HQ, TECH, STORAGE, WALLS, TRAPS & HERO POSTS (5-LAYER 2.5D)
// ============================================================================

export function drawCommandCenter25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  tier: 1 | 2 | 3,
  time: number,
  flash: boolean
) {
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, '#64748B', flash);
  const wallH = u * 0.16;

  // Main monumental armored Citadel bunker hull
  const main = draw25DVolumeBox(
    ctx,
    fx + fw * 0.07,
    fy + fh * 0.06,
    fw * 0.86,
    fh * 0.88,
    wallH,
    {
      roofTop: '#3C4A5E',
      roofMid: '#2B3749',
      roofBot: '#1B2534',
      wallTop: '#202B3D',
      wallBot: '#0D131F',
      rim: '#64748B',
    },
    flash,
    {
      radius: 4,
      ribs: 4,
      gate: { widthRatio: 0.28, color: '#090F1A', glow: 'rgba(100, 180, 210, 0.35)' },
      windows: { count: 4, color: 'rgba(125, 195, 225, 0.45)' },
    }
  );

  // 4 Armored Corner Concrete Bastions (no blinking neon lights)
  const bW = fw * 0.22;
  const bH = fh * 0.22;
  const bastions = [
    [fx + fw * 0.03, fy + fh * 0.03],
    [fx + fw * 0.75, fy + fh * 0.03],
    [fx + fw * 0.03, fy + fh * 0.73],
    [fx + fw * 0.75, fy + fh * 0.73],
  ];
  for (let i = 0; i < bastions.length; i++) {
    const [bx, by] = bastions[i];
    draw25DVolumeBox(
      ctx,
      bx,
      by,
      bW,
      bH,
      u * 0.11,
      {
        roofTop: '#4A596E',
        roofMid: '#374457',
        roofBot: '#253142',
        wallTop: '#1D2737',
        wallBot: '#0B111C',
        rim: tier === 3 ? '#94A3B8' : '#64748B',
      },
      flash,
      { radius: 2.5, ribs: 1, castShadow: true }
    );
  }

  // Subdued tactical Helipad "H" on West deck
  const padX = main.rx + main.rw * 0.22;
  const padY = main.ry + main.rh * 0.52;
  const padR = u * 0.14;
  ctx.fillStyle = '#141C29';
  ctx.strokeStyle = 'rgba(180, 150, 80, 0.55)';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.arc(padX, padY, padR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(203, 180, 110, 0.65)';
  ctx.lineWidth = Math.max(1.2, u * 0.028);
  ctx.beginPath();
  ctx.moveTo(padX - padR * 0.4, padY - padR * 0.42);
  ctx.lineTo(padX - padR * 0.4, padY + padR * 0.42);
  ctx.moveTo(padX + padR * 0.4, padY - padR * 0.42);
  ctx.lineTo(padX + padR * 0.4, padY + padR * 0.42);
  ctx.moveTo(padX - padR * 0.4, padY);
  ctx.lineTo(padX + padR * 0.4, padY);
  ctx.stroke();

  // Elevated Upper Command Bridge Cupola (armored steel + muted smoked-glass skylight)
  const cx = main.rx + main.rw * 0.54;
  const cy = main.ry + main.rh * 0.48;
  const domeR = u * 0.22;
  draw25DCylinder(
    ctx,
    cx,
    cy,
    domeR,
    domeR * 0.85,
    u * 0.13,
    {
      wallLeft: '#1B2534',
      wallMid: '#3C4A5E',
      wallRight: '#0F1622',
      topLight: '#4E5D73',
      topDark: '#232F40',
      rim: '#64748B',
    },
    flash
  );

  const domeTopY = cy - u * 0.065;
  ctx.fillStyle = '#183044';
  ctx.strokeStyle = 'rgba(125, 200, 230, 0.45)';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.ellipse(cx, domeTopY, domeR * 0.64, domeR * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Subtle steel cross-struts over bridge skylight
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(cx - domeR * 0.55, domeTopY);
  ctx.lineTo(cx + domeR * 0.55, domeTopY);
  ctx.moveTo(cx, domeTopY - domeR * 0.45);
  ctx.lineTo(cx, domeTopY + domeR * 0.45);
  ctx.stroke();

  // Rotating Steel Radar Dish on East upper deck
  const radX = main.rx + main.rw * 0.82;
  const radY = main.ry + main.rh * 0.28;
  ctx.save();
  ctx.translate(radX, radY);
  ctx.rotate(time * 1.1);
  ctx.fillStyle = '#94A3B8';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(-u * 0.02, 0, u * 0.09, -Math.PI * 0.6, Math.PI * 0.6, true);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawAlloyFactory25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  time: number,
  flash: boolean
) {
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, '#B47B38', flash);

  // Open side yard with conveyor belt & stacked dark-steel I-beams (Right 32%)
  const yardX = fx + fw * 0.65;
  const yardW = fw * 0.29;
  ctx.fillStyle = '#0E1522';
  ctx.fillRect(yardX, fy + fh * 0.14, yardW, fh * 0.72);

  // Animated conveyor belt slats
  const beltOff = (time * 10) % 6;
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.0;
  for (let sy = fy + fh * 0.16 + beltOff; sy < fy + fh * 0.56; sy += 6) {
    ctx.beginPath();
    ctx.moveTo(yardX + 2, sy);
    ctx.lineTo(yardX + yardW - 2, sy);
    ctx.stroke();
  }
  // Muted warm alloy ingots moving on belt
  const ingotY = fy + fh * 0.18 + ((time * 10) % (fh * 0.34));
  ctx.fillStyle = '#C2783A';
  ctx.fillRect(yardX + yardW * 0.22, ingotY, yardW * 0.56, Math.max(2.4, u * 0.065));

  // Stacked steel I-beams in lower yard
  for (let i = 0; i < 3; i++) {
    const by = fy + fh * 0.64 + i * Math.max(2.6, u * 0.068);
    ctx.fillStyle = i === 0 ? '#94A3B8' : '#64748B';
    ctx.fillRect(yardX + 1.5, by, yardW - 3, Math.max(2, u * 0.048));
    ctx.fillStyle = '#334155';
    ctx.fillRect(yardX + 1.5, by + Math.max(1.2, u * 0.03), yardW - 3, 1);
  }

  // Main Industrial Foundry Hall (Left 62%) with dark steel facade & muted furnace slit
  const hall = draw25DVolumeBox(
    ctx,
    fx + fw * 0.06,
    fy + fh * 0.12,
    fw * 0.58,
    fh * 0.76,
    u * 0.2,
    {
      roofTop: '#475569',
      roofMid: '#334155',
      roofBot: '#243042',
      wallTop: '#222D3E',
      wallBot: '#0F1622',
      rim: '#64748B',
    },
    flash,
    {
      radius: 2.5,
      ribs: 3,
      gate: { widthRatio: 0.44, color: '#16110E', glow: 'rgba(217, 119, 6, 0.55)' },
      castShadow: true,
    }
  );

  // Sloped corrugated pitched roof ridge
  const ridgeX = hall.rx + hall.rw * 0.5;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.fillRect(hall.rx + 2, hall.ry + 2, hall.rw * 0.48, hall.rh - 4);
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(ridgeX, hall.ry + 1);
  ctx.lineTo(ridgeX, hall.ry + hall.rh - 1);
  ctx.stroke();

  // Corrugated roof ribs
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.lineWidth = 0.8;
  for (let i = 1; i <= 4; i++) {
    const ry = hall.ry + (hall.rh * i) / 5;
    ctx.beginPath();
    ctx.moveTo(hall.rx + 2, ry);
    ctx.lineTo(hall.rx + hall.rw - 2, ry);
    ctx.stroke();
  }

  // 2 Heavy Gunmetal Smokestacks with soft smoke
  const stackR = u * 0.088;
  const s1x = hall.rx + hall.rw * 0.26;
  const s1y = hall.ry + hall.rh * 0.28;
  const s2x = hall.rx + hall.rw * 0.26;
  const s2y = hall.ry + hall.rh * 0.68;

  for (let i = 0; i < 2; i++) {
    const sx = i === 0 ? s1x : s2x;
    const sy = i === 0 ? s1y : s2y;
    const c = draw25DCylinder(
      ctx,
      sx,
      sy,
      stackR,
      stackR * 0.75,
      u * 0.18,
      {
        wallLeft: '#263244',
        wallMid: '#64748B',
        wallRight: '#161F2E',
        topLight: '#475569',
        topDark: '#0F172A',
        rim: '#94A3B8',
      },
      flash
    );
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.ellipse(sx, c.topY, stackR * 0.58, stackR * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    drawSmokePuffs(ctx, sx, c.topY - 1, u, time, i * 0.5);
  }
}

export function drawPlasmaSynthesizer25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  time: number,
  flash: boolean
) {
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, '#4C8BAE', flash);

  // Unified dark armored concrete-steel industrial station (NO purple roof!)
  const base = draw25DVolumeBox(
    ctx,
    fx + fw * 0.07,
    fy + fh * 0.16,
    fw * 0.86,
    fh * 0.74,
    u * 0.18,
    {
      roofTop: '#364457',
      roofMid: '#263244',
      roofBot: '#182231',
      wallTop: '#1E293B',
      wallBot: '#0C121D',
      rim: '#64748B',
    },
    flash,
    {
      radius: 3.5,
      ribs: 3,
      gate: { widthRatio: 0.28, color: '#09101C' },
      castShadow: true,
    }
  );

  // Overhead steel collector pipes connecting twin condensers to central chamber
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = Math.max(1.8, u * 0.055);
  ctx.beginPath();
  ctx.moveTo(base.rx + base.rw * 0.2, base.ry + base.rh * 0.34);
  ctx.lineTo(base.rx + base.rw * 0.8, base.ry + base.rh * 0.34);
  ctx.moveTo(base.rx + base.rw * 0.2, base.ry + base.rh * 0.66);
  ctx.lineTo(base.rx + base.rw * 0.8, base.ry + base.rh * 0.66);
  ctx.stroke();

  // Left & Right Armored Cooling Condenser Towers
  const condR = u * 0.115;
  const cy = base.ry + base.rh * 0.5;
  for (const fracX of [0.2, 0.8]) {
    const cx = base.rx + base.rw * fracX;
    const c = draw25DCylinder(
      ctx,
      cx,
      cy,
      condR,
      condR * 0.78,
      u * 0.26,
      {
        wallLeft: '#243042',
        wallMid: '#526278',
        wallRight: '#151E2C',
        topLight: '#475569',
        topDark: '#1E293B',
        rim: '#64748B',
      },
      flash
    );
    // Cooling louver rings
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(cx, c.topY + u * 0.09, condR * 0.96, condR * 0.52, 0, 0, Math.PI);
    ctx.stroke();
  }

  // Central Shielded Plasma Containment Silo with narrow muted blue sight-glass (5% accent)
  const midX = base.rx + base.rw * 0.5;
  const midR = u * 0.145;
  const midCyl = draw25DCylinder(
    ctx,
    midX,
    cy,
    midR,
    midR * 0.78,
    u * 0.3,
    {
      wallLeft: '#1E293B',
      wallMid: '#475569',
      wallRight: '#111827',
      topLight: '#64748B',
      topDark: '#263244',
      rim: '#94A3B8',
    },
    flash
  );

  // Narrow vertical sight-glass slit showing restrained sky-blue plasma inside
  const pulse = 0.52 + Math.sin(time * 3.2) * 0.14;
  ctx.fillStyle = `rgba(56, 189, 248, ${pulse.toFixed(2)})`;
  ctx.fillRect(midX - Math.max(1.8, midR * 0.2), midCyl.topY + u * 0.06, Math.max(3.6, midR * 0.4), u * 0.16);
}

export function drawNanoIncubator25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  time: number,
  flash: boolean
) {
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, '#3B8A70', flash);

  // Sealed Biotech Production Module (unified dark gunmetal steel + south airlock)
  const base = draw25DVolumeBox(
    ctx,
    fx + fw * 0.07,
    fy + fh * 0.14,
    fw * 0.86,
    fh * 0.76,
    u * 0.18,
    {
      roofTop: '#364457',
      roofMid: '#263244',
      roofBot: '#182231',
      wallTop: '#1E293B',
      wallBot: '#0C121D',
      rim: '#64748B',
    },
    flash,
    {
      radius: 4,
      ribs: 3,
      gate: { widthRatio: 0.3, color: '#091218', glow: 'rgba(52, 211, 153, 0.35)' },
      castShadow: true,
    }
  );

  // Two recessed frosted cylindrical bio-chambers under protective steel arch ribs
  const pulse = 0.48 + Math.sin(time * 2.8) * 0.14;
  const chamberW = base.rw * 0.34;
  const chamberH = base.rh * 0.62;
  const cy = base.ry + base.rh * 0.19;

  for (const fracX of [0.12, 0.54]) {
    const cx0 = base.rx + base.rw * fracX;
    // Recessed chamber housing
    ctx.fillStyle = '#0F1824';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1;
    roundRectPath(ctx, cx0, cy, chamberW, chamberH, 4);
    ctx.fill();
    ctx.stroke();

    // Frosted muted emerald glass cylinder inside
    ctx.fillStyle = `rgba(45, 160, 120, ${pulse.toFixed(2)})`;
    roundRectPath(ctx, cx0 + 2.5, cy + 3, chamberW - 5, chamberH - 6, 3);
    ctx.fill();

    // Protective steel reinforcement bands across glass
    ctx.fillStyle = '#334155';
    ctx.fillRect(cx0 + 1, cy + chamberH * 0.32, chamberW - 2, 2);
    ctx.fillRect(cx0 + 1, cy + chamberH * 0.66, chamberW - 2, 2);
  }
}

export function drawEnergyReactor25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  time: number,
  flash: boolean
) {
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, '#4C8BAE', flash);

  // Heavy Rectangular Turbine Substation Hall
  const hall = draw25DVolumeBox(
    ctx,
    fx + fw * 0.08,
    fy + fh * 0.14,
    fw * 0.84,
    fh * 0.74,
    u * 0.19,
    {
      roofTop: '#3B495C',
      roofMid: '#293548',
      roofBot: '#1A2434',
      wallTop: '#1E293B',
      wallBot: '#0C121D',
      rim: '#64748B',
    },
    flash,
    { radius: 3, ribs: 4, castShadow: true }
  );

  // Massive cooling radiator fins along left & right flanks
  ctx.fillStyle = '#18212F';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 0.9;
  const finW = hall.rw * 0.16;
  const finH = hall.rh * 0.72;
  const finY = hall.ry + hall.rh * 0.14;
  for (const fx0 of [hall.rx + hall.rw * 0.06, hall.rx + hall.rw * 0.78]) {
    ctx.fillRect(fx0, finY, finW, finH);
    ctx.strokeRect(fx0, finY, finW, finH);
    for (let i = 1; i <= 4; i++) {
      const ly = finY + (finH * i) / 5;
      ctx.beginPath();
      ctx.moveTo(fx0, ly);
      ctx.lineTo(fx0 + finW, ly);
      ctx.stroke();
    }
  }

  // Central Shielded Core Grate with restrained muted cyan glow underneath
  const cx = hall.rx + hall.rw * 0.5;
  const cy = hall.ry + hall.rh * 0.5;
  const rOut = Math.min(hall.rw, hall.rh) * 0.34;
  const pulse = 0.45 + Math.sin(time * 3.6) * 0.15;

  ctx.fillStyle = '#0A1220';
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, rOut, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = `rgba(56, 189, 248, ${pulse.toFixed(2)})`;
  ctx.beginPath();
  ctx.arc(cx, cy, rOut * 0.62, 0, Math.PI * 2);
  ctx.fill();

  // Heavy protective steel grate bars over core
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = Math.max(1.5, u * 0.04);
  ctx.beginPath();
  ctx.moveTo(cx - rOut * 0.85, cy);
  ctx.lineTo(cx + rOut * 0.85, cy);
  ctx.moveTo(cx, cy - rOut * 0.85);
  ctx.lineTo(cx, cy + rOut * 0.85);
  ctx.stroke();
}

export function drawStorage25D(
  ctx: CanvasRenderingContext2D,
  defId: 'alloy_storage' | 'plasma_storage' | 'nanite_bunker' | 'energy_storage',
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  time: number,
  fillRatio: number,
  flash: boolean
) {
  const ratio = Math.max(0.08, Math.min(1, fillRatio));
  const accent =
    defId === 'alloy_storage'
      ? '#F59E0B'
      : defId === 'plasma_storage'
        ? '#C084FC'
        : defId === 'nanite_bunker'
          ? '#34D399'
          : '#2DD4BF';
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, accent, flash);

  if (defId === 'alloy_storage') {
    // Realistic Cargo Terminal Bay with visible alloy crate stacks scaled by fillRatio
    const bay = draw25DVolumeBox(
      ctx,
      fx + fw * 0.07,
      fy + fh * 0.1,
      fw * 0.86,
      fh * 0.8,
      u * 0.17,
      {
        roofTop: '#475569',
        roofMid: '#334155',
        roofBot: '#243042',
        wallTop: '#202B3D',
        wallBot: '#0D131F',
        rim: '#64748B',
      },
      flash,
      { radius: 2.5, ribs: 3, gate: { widthRatio: 0.36, color: '#0B1120' } }
    );

    // Open cargo recess on roof revealing stacked gunmetal-amber alloy bars
    const innerX = bay.rx + bay.rw * 0.1;
    const innerY = bay.ry + bay.rh * 0.12;
    const innerW = bay.rw * 0.8;
    const innerH = bay.rh * 0.76;
    ctx.fillStyle = '#0D1420';
    ctx.fillRect(innerX, innerY, innerW, innerH);

    const visibleCrates = Math.max(1, Math.round(ratio * 6));
    const cw = (innerW - 6) / 3;
    const ch = (innerH - 5) / 2;
    for (let i = 0; i < visibleCrates; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const cx0 = innerX + 2 + col * (cw + 1);
      const cy0 = innerY + 2 + row * (ch + 1);
      draw25DVolumeBox(
        ctx,
        cx0,
        cy0,
        cw - 1,
        ch - 1,
        Math.max(2.5, ch * 0.28),
        {
          roofTop: '#B47B38',
          roofMid: '#8C5B26',
          roofBot: '#6B441B',
          wallTop: '#543516',
          wallBot: '#2B1A0B',
          rim: '#C89B5B',
        },
        flash,
        { radius: 1.5, ribs: 0 }
      );
    }
    return;
  }

  // Pressurized Steel Cistern Tanks / Armored Vault for Plasma / Nanite / Energy Storage
  const rack = draw25DVolumeBox(
    ctx,
    fx + fw * 0.08,
    fy + fh * 0.14,
    fw * 0.84,
    fh * 0.74,
    u * 0.15,
    {
      roofTop: '#364457',
      roofMid: '#263244',
      roofBot: '#182231',
      wallTop: '#1E293B',
      wallBot: '#0C121D',
      rim: '#64748B',
    },
    flash,
    { radius: 3.5, ribs: 2, castShadow: true }
  );

  const count = defId === 'nanite_bunker' ? 3 : 2;
  const tankW = (rack.rw * 0.78) / count - 2;
  const tankH = rack.rh * 0.72;
  const liquidColor =
    defId === 'plasma_storage'
      ? 'rgba(56, 189, 248, 0.55)'
      : defId === 'nanite_bunker'
        ? 'rgba(52, 180, 130, 0.55)'
        : 'rgba(76, 139, 174, 0.55)';
  void time;

  for (let i = 0; i < count; i++) {
    const tx = rack.rx + rack.rw * 0.11 + i * (tankW + 3);
    const ty = rack.ry + rack.rh * 0.14;

    // Pressurized steel tank body
    ctx.fillStyle = '#182231';
    roundRectPath(ctx, tx, ty, tankW, tankH, 4);
    ctx.fill();
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.0;
    ctx.stroke();

    // Narrow vertical sight-glass fill gauge
    const gaugeW = Math.max(2.5, tankW * 0.28);
    const gaugeX = tx + (tankW - gaugeW) / 2;
    ctx.fillStyle = '#090F1A';
    ctx.fillRect(gaugeX, ty + 3, gaugeW, tankH - 6);
    const fillH = Math.max(2, (tankH - 8) * ratio);
    ctx.fillStyle = liquidColor;
    ctx.fillRect(gaugeX + 0.5, ty + tankH - 3 - fillH, gaugeW - 1, fillH);

    // Steel strapping bands
    ctx.fillStyle = '#475569';
    ctx.fillRect(tx, ty + tankH * 0.3, tankW, 1.5);
    ctx.fillRect(tx, ty + tankH * 0.68, tankW, 1.5);
  }
}

export function drawWeaponForge25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  time: number,
  flash: boolean
) {
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, '#B47B38', flash);

  // Heavy Military Assembly Hangar with ribbed roof & roll-up blast gate
  const hall = draw25DVolumeBox(
    ctx,
    fx + fw * 0.06,
    fy + fh * 0.08,
    fw * 0.88,
    fh * 0.84,
    u * 0.2,
    {
      roofTop: '#414F63',
      roofMid: '#2D3A4D',
      roofBot: '#1E293B',
      wallTop: '#222D3E',
      wallBot: '#0E1522',
      rim: '#64748B',
    },
    flash,
    {
      radius: 3.5,
      ribs: 4,
      gate: { widthRatio: 0.44, color: '#14110F', glow: 'rgba(217, 119, 6, 0.5)' },
      castShadow: true,
    }
  );

  // Recessed Assembly Bay inside retracted roof doors
  const pitX = hall.rx + hall.rw * 0.16;
  const pitY = hall.ry + hall.rh * 0.22;
  const pitW = hall.rw * 0.68;
  const pitH = hall.rh * 0.56;
  const cx = pitX + pitW / 2;
  const cy = pitY + pitH / 2;

  ctx.fillStyle = '#111622';
  roundRectPath(ctx, pitX, pitY, pitW, pitH, 2.5);
  ctx.fill();

  // Sliding armored roof panels
  ctx.fillStyle = '#475569';
  ctx.fillRect(hall.rx + hall.rw * 0.08, hall.ry + 2, hall.rw * 0.84, hall.rh * 0.15);
  ctx.fillRect(hall.rx + hall.rw * 0.08, hall.ry + hall.rh * 0.83, hall.rw * 0.84, hall.rh * 0.14);

  // Overhead steel gantry crane beam
  ctx.fillStyle = '#64748B';
  ctx.fillRect(pitX - 2, cy - u * 0.04, pitW + 4, Math.max(2.5, u * 0.07));

  // Articulated welding crane trolley moving along beam
  const swing = Math.sin(time * 2.2) * pitW * 0.24;
  ctx.fillStyle = '#94A3B8';
  ctx.fillRect(cx + swing - 3, cy - u * 0.06, 6, Math.max(4, u * 0.11));

  // Subtle warm welding spark
  if (Math.sin(time * 10) > 0.55) {
    ctx.fillStyle = 'rgba(251, 191, 36, 0.78)';
    ctx.beginPath();
    ctx.arc(cx + swing, cy + u * 0.03, Math.max(1.4, u * 0.035), 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawSynthesisLab25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  time: number,
  flash: boolean
) {
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, '#4C8BAE', flash);

  // Clean Matte Slate-Steel Science Complex with narrow lab window strip
  const lab = draw25DVolumeBox(
    ctx,
    fx + fw * 0.07,
    fy + fh * 0.1,
    fw * 0.86,
    fh * 0.82,
    u * 0.19,
    {
      roofTop: '#64748B',
      roofMid: '#4B5B70',
      roofBot: '#334155',
      wallTop: '#2B3749',
      wallBot: '#141D2B',
      rim: '#94A3B8',
    },
    flash,
    {
      radius: 4,
      ribs: 2,
      windows: { count: 4, color: 'rgba(125, 200, 230, 0.5)' },
      castShadow: true,
    }
  );

  // Matte Geodesic Observatory Dome on roof (architectural steel, no rainbow hologram!)
  const cx = lab.rx + lab.rw * 0.46;
  const cy = lab.ry + lab.rh * 0.5;
  const domeR = Math.min(lab.rw, lab.rh) * 0.36;

  ctx.fillStyle = '#263244';
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(cx, cy, domeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Geodesic dome ribs & observatory slit
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.32)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.ellipse(cx, cy, domeR * 0.48, domeR, 0, 0, Math.PI * 2);
  ctx.moveTo(cx - domeR, cy);
  ctx.lineTo(cx + domeR, cy);
  ctx.stroke();

  ctx.fillStyle = 'rgba(76, 139, 174, 0.55)';
  ctx.fillRect(cx - domeR * 0.12, cy - domeR * 0.72, domeR * 0.24, domeR * 0.55);

  // Twin roof comm antennas on East wing
  const ax = lab.rx + lab.rw * 0.84;
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(ax, lab.ry + lab.rh * 0.3);
  ctx.lineTo(ax, lab.ry + lab.rh * 0.12);
  ctx.moveTo(ax, lab.ry + lab.rh * 0.7);
  ctx.lineTo(ax, lab.ry + lab.rh * 0.52);
  ctx.stroke();
  void time;
}

export function drawExpeditionHangar25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  time: number,
  flash: boolean
) {
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, '#94A3B8', flash);

  // Concrete Flight Apron Tarmac with muted yellow-gray hazard striping
  const deckX = fx + fw * 0.08;
  const deckY = fy + fh * 0.44;
  const deckW = fw * 0.84;
  const deckH = fh * 0.46;
  ctx.fillStyle = '#111824';
  roundRectPath(ctx, deckX, deckY, deckW, deckH, 2.5);
  ctx.fill();

  const stripeH = Math.max(2.4, fh * 0.075);
  const sy = deckY + deckH - stripeH;
  ctx.fillStyle = '#141B26';
  ctx.fillRect(deckX, sy, deckW, stripeH);
  ctx.fillStyle = 'rgba(180, 150, 75, 0.55)';
  const segW = deckW / 8;
  for (let i = 0; i < 8; i += 2) {
    ctx.fillRect(deckX + i * segW, sy, segW, stripeH);
  }

  // North Curved-Vault Hangar Building with dark open blast bay doors
  const hang = draw25DVolumeBox(
    ctx,
    fx + fw * 0.08,
    fy + fh * 0.06,
    fw * 0.84,
    fh * 0.46,
    u * 0.16,
    {
      roofTop: '#435166',
      roofMid: '#303D50',
      roofBot: '#1E293B',
      wallTop: '#222D3E',
      wallBot: '#0E1522',
      rim: '#64748B',
    },
    flash,
    {
      radius: 3,
      ribs: 3,
      gate: { widthRatio: 0.58, color: '#060A12', glow: 'rgba(100, 160, 195, 0.32)' },
      castShadow: true,
    }
  );

  // Corrugated hangar roof arches
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.lineWidth = 0.85;
  for (let i = 1; i <= 4; i++) {
    const rx = hang.rx + (hang.rw * i) / 5;
    ctx.beginPath();
    ctx.moveTo(rx, hang.ry + 2);
    ctx.lineTo(rx, hang.ry + hang.rh - 2);
    ctx.stroke();
  }

  // Parked Sleek Titanium Recon Drone on Apron
  const cx = fx + fw * 0.5;
  const dy = deckY + deckH * 0.44 + Math.sin(time * 2.2) * 0.5;
  ctx.fillStyle = 'rgba(2, 6, 23, 0.6)';
  ctx.beginPath();
  ctx.ellipse(cx + 1.5, dy + u * 0.07, u * 0.16, u * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = flash ? '#FFFFFF' : '#94A3B8';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(cx, dy - u * 0.16);
  ctx.lineTo(cx + u * 0.19, dy + u * 0.07);
  ctx.lineTo(cx + u * 0.05, dy + u * 0.04);
  ctx.lineTo(cx, dy + u * 0.12);
  ctx.lineTo(cx - u * 0.05, dy + u * 0.04);
  ctx.lineTo(cx - u * 0.19, dy + u * 0.07);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Muted cockpit visor
  ctx.fillStyle = '#4C8BAE';
  ctx.beginPath();
  ctx.ellipse(cx, dy - u * 0.04, u * 0.03, u * 0.05, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawWorkshopOrDock25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  time: number,
  flash: boolean
) {
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, '#B47B38', flash);

  // Compact Military Munitions Workshop with loading ramp & ammo crates
  const box = draw25DVolumeBox(
    ctx,
    fx + fw * 0.08,
    fy + fh * 0.1,
    fw * 0.84,
    fh * 0.78,
    u * 0.17,
    {
      roofTop: '#3C4A5E',
      roofMid: '#2A3648',
      roofBot: '#1B2534',
      wallTop: '#202B3D',
      wallBot: '#0D131F',
      rim: '#64748B',
    },
    flash,
    {
      radius: 3,
      ribs: 3,
      gate: { widthRatio: 0.38, color: '#0B101A', glow: 'rgba(180, 123, 56, 0.38)' },
      castShadow: true,
    }
  );

  // Roof vent & stacked military supply crates on loading deck
  ctx.fillStyle = '#182231';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 0.9;
  ctx.fillRect(box.rx + box.rw * 0.12, box.ry + box.rh * 0.18, box.rw * 0.34, box.rh * 0.62);
  ctx.strokeRect(box.rx + box.rw * 0.12, box.ry + box.rh * 0.18, box.rw * 0.34, box.rh * 0.62);

  // Subtle amber crate accents
  ctx.fillStyle = '#526278';
  ctx.fillRect(box.rx + box.rw * 0.56, box.ry + box.rh * 0.22, box.rw * 0.28, box.rh * 0.24);
  ctx.fillRect(box.rx + box.rw * 0.56, box.ry + box.rh * 0.54, box.rw * 0.28, box.rh * 0.24);
  ctx.fillStyle = 'rgba(180, 123, 56, 0.65)';
  ctx.fillRect(box.rx + box.rw * 0.56, box.ry + box.rh * 0.22, box.rw * 0.28, 2);
  ctx.fillRect(box.rx + box.rw * 0.56, box.ry + box.rh * 0.54, box.rw * 0.28, 2);
  void time;
}

export function drawEnergyWall25D(
  ctx: CanvasRenderingContext2D,
  defId: 'energy_wall' | 'energy_gate',
  x: number,
  y: number,
  w: number,
  h: number,
  level: number,
  time: number,
  neighbors: BaseStructureRenderOptions['wallNeighbors'],
  flash: boolean
) {
  const isGate = defId === 'energy_gate';
  // Restrained military tier wire (thin subtle thread instead of loud neon blocks)
  const tierColor = isGate ? '#8B74B8' : level >= 10 ? '#B89B4C' : level >= 5 ? '#4C8BAE' : '#4E7D8B';
  const pulse = 0.42 + Math.sin(time * 2.4) * 0.1;

  const cx = x + w / 2;
  const cy = y + h / 2;
  const wallThick = Math.max(6, Math.min(w, h) * 0.46);
  const wallH = Math.max(3.5, Math.min(w, h) * 0.24);
  const topY = cy - wallThick * 0.55;

  const up = Boolean(neighbors?.up);
  const down = Boolean(neighbors?.down);
  const left = Boolean(neighbors?.left);
  const right = Boolean(neighbors?.right);

  // 1. Cast drop shadow
  ctx.fillStyle = 'rgba(2, 6, 23, 0.58)';
  if (left || right) {
    const sx = left ? x : cx - wallThick * 0.5;
    const sw = (left ? w / 2 : wallThick * 0.5) + (right ? w / 2 : wallThick * 0.5);
    ctx.fillRect(sx + 2, topY + wallH + 3, sw, wallThick);
  }
  if (up || down || (!left && !right)) {
    const sy = up ? y : topY;
    const sh = (up ? cy - y : 0) + (down ? y + h - cy : wallThick + wallH);
    ctx.fillRect(cx - wallThick * 0.5 + 2, sy + 3, wallThick, sh);
  }

  // 2. Horizontal armored concrete-steel barrier span
  if (left || right) {
    const sx = left ? x : cx - wallThick * 0.5;
    const sw = (left ? w / 2 : wallThick * 0.5) + (right ? w / 2 : wallThick * 0.5);

    ctx.fillStyle = flash ? '#CBD5E1' : '#131B28';
    ctx.fillRect(sx, topY + wallThick * 0.68, sw, wallH);
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.85)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(sx, topY + wallThick * 0.68, sw, wallH);

    ctx.fillStyle = flash ? '#FFFFFF' : '#2C384B';
    ctx.fillRect(sx, topY, sw, wallThick * 0.68);
    ctx.fillStyle = 'rgba(203, 213, 225, 0.16)';
    ctx.fillRect(sx, topY, sw, 1.0);

    // Thin restrained energy filament along top center
    ctx.fillStyle = tierColor;
    ctx.globalAlpha = pulse;
    ctx.fillRect(sx, topY + wallThick * 0.28, sw, Math.max(1.2, wallThick * 0.13));
    ctx.globalAlpha = 1;
  }

  // 3. Vertical armored concrete-steel barrier span
  if (up || down) {
    const sy = up ? y : topY;
    const sh = (up ? topY - y : 0) + (down ? y + h - topY : wallThick * 0.68);

    ctx.fillStyle = flash ? '#FFFFFF' : '#2C384B';
    ctx.fillRect(cx - wallThick * 0.44, sy, wallThick * 0.88, sh);
    ctx.fillStyle = '#131B28';
    ctx.fillRect(cx + wallThick * 0.28, sy, wallThick * 0.16, sh);

    ctx.fillStyle = tierColor;
    ctx.globalAlpha = pulse;
    ctx.fillRect(cx - Math.max(0.7, wallThick * 0.07), sy, Math.max(1.2, wallThick * 0.14), sh);
    ctx.globalAlpha = 1;
  }

  // 4. Heavy Concrete-Steel Junction Pillar Post
  const isStraightRun = (left && right && !up && !down) || (up && down && !left && !right);
  const postW = isStraightRun ? wallThick * 0.72 : wallThick * 1.16;
  const postH = isStraightRun ? wallThick * 0.84 : wallThick * 1.18;

  draw25DVolumeBox(
    ctx,
    cx - postW / 2,
    cy - postH * 0.56,
    postW,
    postH,
    Math.max(3, wallH * 0.9),
    {
      roofTop: '#4B5A70',
      roofMid: '#374559',
      roofBot: '#253142',
      wallTop: '#1A2434',
      wallBot: '#0B101A',
      rim: '#64748B',
    },
    flash,
    { radius: 2, ribs: 0 }
  );

  // Subtle recessed indicator cap on top of post
  ctx.fillStyle = tierColor;
  ctx.globalAlpha = 0.7;
  ctx.beginPath();
  ctx.arc(cx, cy - postH * 0.28, Math.max(1.2, postW * 0.13), 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

export function drawTrap25D(
  ctx: CanvasRenderingContext2D,
  defId: 'emp_mine' | 'cryo_trap' | 'plasma_mine' | 'grav_mine',
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  time: number,
  triggered: boolean,
  flash: boolean
) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const r = Math.min(w, h) * 0.38;
  const accent =
    defId === 'cryo_trap'
      ? '#38BDF8'
      : defId === 'plasma_mine'
        ? '#F97316'
        : defId === 'grav_mine'
          ? '#A855F7'
          : '#FACC15';

  // Recessed floor plate
  ctx.fillStyle = '#090F1D';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1;
  drawPolygon(ctx, cx, cy, r * 1.08, 8, Math.PI / 8);
  ctx.fill();
  ctx.stroke();

  if (triggered) {
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.45)';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.5, 0, Math.PI * 2);
    ctx.stroke();
    return;
  }

  // Slight raised emitter cap
  draw25DCylinder(
    ctx,
    cx,
    cy,
    r * 0.72,
    r * 0.6,
    Math.max(2, u * 0.08),
    {
      wallLeft: '#1E293B',
      wallMid: '#475569',
      wallRight: '#0F172A',
      topLight: '#475569',
      topDark: '#1E293B',
      rim: accent,
    },
    flash
  );

  const blink = 0.55 + Math.sin(time * 6) * 0.45;
  drawRadialBloom(ctx, cx, cy - u * 0.04, r * 0.9, accent, 'rgba(0,0,0,0)', blink * 0.6);
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(cx, cy - u * 0.04, r * 0.25, 0, Math.PI * 2);
  ctx.fill();
}

export function drawHeroPost25D(
  ctx: CanvasRenderingContext2D,
  defId: 'hero_post_titan' | 'hero_post_valkyrie' | 'hero_post_nova',
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  time: number,
  flash: boolean
) {
  const accent =
    defId === 'hero_post_titan'
      ? '#B47B38'
      : defId === 'hero_post_valkyrie'
        ? '#9B659E'
        : '#3B8A70';
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, accent, flash);

  // Fortified Drop-Pod Outpost Bunker Pad
  const pad = draw25DVolumeBox(
    ctx,
    fx + fw * 0.1,
    fy + fh * 0.12,
    fw * 0.8,
    fh * 0.76,
    u * 0.14,
    {
      roofTop: '#364457',
      roofMid: '#263244',
      roofBot: '#182231',
      wallTop: '#1E293B',
      wallBot: '#0C121D',
      rim: '#64748B',
    },
    flash,
    { radius: 4, ribs: 2, gate: { widthRatio: 0.34, color: '#0A0F1A' }, castShadow: true }
  );

  const cx = pad.rx + pad.rw / 2;
  const cy = pad.ry + pad.rh / 2;

  // Recessed armored drop-bay ring
  ctx.fillStyle = '#0D1420';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.25;
  drawPolygon(ctx, cx, cy, u * 0.22, 6, Math.PI / 6);
  ctx.fill();
  ctx.stroke();

  // Muted class insignia
  ctx.strokeStyle = '#CBD5E1';
  ctx.fillStyle = accent;
  ctx.lineWidth = 1.0;
  if (defId === 'hero_post_titan') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - u * 0.12);
    ctx.lineTo(cx + u * 0.1, cy - u * 0.04);
    ctx.lineTo(cx + u * 0.07, cy + u * 0.07);
    ctx.lineTo(cx, cy + u * 0.12);
    ctx.lineTo(cx - u * 0.07, cy + u * 0.07);
    ctx.lineTo(cx - u * 0.1, cy - u * 0.04);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (defId === 'hero_post_valkyrie') {
    ctx.beginPath();
    ctx.arc(cx, cy, u * 0.09, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - u * 0.13, cy);
    ctx.lineTo(cx + u * 0.13, cy);
    ctx.moveTo(cx, cy - u * 0.13);
    ctx.lineTo(cx, cy + u * 0.13);
    ctx.stroke();
  } else {
    const arm = u * 0.11;
    const th = u * 0.05;
    ctx.fillRect(cx - arm, cy - th / 2, arm * 2, th);
    ctx.fillRect(cx - th / 2, cy - arm, th, arm * 2);
  }
  void time;
}

export function drawOrbitalOrTrade25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  time: number,
  flash: boolean
) {
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, '#38BDF8', flash);
  const pad = draw25DVolumeBox(
    ctx,
    fx + fw * 0.08,
    fy + fh * 0.1,
    fw * 0.84,
    fh * 0.8,
    u * 0.16,
    {
      roofTop: '#475569',
      roofMid: '#334155',
      roofBot: '#1E293B',
      wallTop: '#1E293B',
      wallBot: '#0F172A',
      rim: '#38BDF8',
    },
    flash,
    { radius: 4, ribs: 2, castShadow: true }
  );
  const cx = pad.rx + pad.rw / 2;
  const cy = pad.ry + pad.rh / 2;
  const shaft = Math.min(pad.rw, pad.rh) * 0.48;
  ctx.fillStyle = '#020617';
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 1.5;
  ctx.fillRect(cx - shaft / 2, cy - shaft / 2, shaft, shaft);
  ctx.strokeRect(cx - shaft / 2, cy - shaft / 2, shaft, shaft);
  drawRadialBloom(ctx, cx, cy, shaft * 0.85, 'rgba(224,242,254,0.95)', 'rgba(56,189,248,0.3)', 0.78 + Math.sin(time * 5) * 0.2);
}
