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

  // Subtle role accent technical corner ticks
  const tick = Math.max(3, u * 0.1);
  ctx.strokeStyle = accentColor;
  ctx.globalAlpha *= 0.55;
  ctx.lineWidth = 1.25;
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

  // Top armored deck
  const topGrad = ctx.createLinearGradient(cx - r, topCy - r, cx + r, topCy + r);
  topGrad.addColorStop(0, flash ? '#FFFFFF' : '#3B4B63');
  topGrad.addColorStop(0.5, flash ? '#FFFFFF' : '#243147');
  topGrad.addColorStop(1, flash ? '#FFFFFF' : '#172133');
  ctx.fillStyle = topGrad;
  drawPolygon(ctx, cx, topCy, r, sides, rot);
  ctx.fill();

  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.35;
  ctx.stroke();

  // Inner recessed turret ring
  ctx.fillStyle = '#0B1220';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.38)';
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.arc(cx, topCy, r * 0.68, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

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
  const pulse = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(time * 3.8 + phase), 3);
  if (pulse > 0.35) {
    drawRadialBloom(ctx, x, y, r * 3.4, color, 'rgba(0,0,0,0)', pulse * 0.55);
  }
  ctx.fillStyle = color;
  ctx.globalAlpha *= 0.4 + pulse * 0.6;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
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

  // 2. Unlocked outpost tactical armor deck (dark graphite metal plates)
  const deckGrad = ctx.createRadialGradient(
    centerPx,
    centerPx,
    unlockedPx * 0.06,
    centerPx,
    centerPx,
    unlockedPx * 0.72
  );
  deckGrad.addColorStop(0, isCombat ? '#141E30' : '#182336');
  deckGrad.addColorStop(0.55, isCombat ? '#0E1525' : '#111929');
  deckGrad.addColorStop(1, isCombat ? '#090E1A' : '#0B111E');
  ctx.fillStyle = deckGrad;
  ctx.fillRect(minPx, minPx, unlockedPx, unlockedPx);

  // Subtle 2x2 dark graphite metal armor slab texture + corner rivets
  for (let gy = bounds.min; gy <= bounds.max; gy += 2) {
    for (let gx = bounds.min; gx <= bounds.max; gx += 2) {
      const pw = Math.min(2, bounds.max - gx + 1) * cellPx;
      const ph = Math.min(2, bounds.max - gy + 1) * cellPx;
      const x0 = gx * cellPx;
      const y0 = gy * cellPx;
      const checker = ((gx + gy) >> 1) & 1;

      ctx.fillStyle = checker ? 'rgba(255, 255, 255, 0.018)' : 'rgba(2, 6, 23, 0.14)';
      ctx.fillRect(x0 + 1, y0 + 1, pw - 2, ph - 2);

      // Faint plate seam
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.045)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x0 + 0.5, y0 + 0.5, pw - 1, ph - 1);

      // Tiny recessed corner rivets on plates
      ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.fillRect(x0 + 3, y0 + 3, 1.5, 1.5);
      ctx.fillRect(x0 + pw - 4.5, y0 + 3, 1.5, 1.5);
    }
  }

  // Soft ambient tactical illumination halo around HQ center
  drawRadialBloom(
    ctx,
    centerPx,
    centerPx,
    unlockedPx * 0.42,
    isCombat ? 'rgba(56, 189, 248, 0.09)' : 'rgba(56, 189, 248, 0.13)',
    'rgba(14, 165, 233, 0.03)',
    1
  );

  // Subtle central approach roads (North, South, East, West) leading to HQ
  const roadW = cellPx * 1.3;
  ctx.fillStyle = 'rgba(30, 41, 59, 0.24)';
  ctx.fillRect(centerPx - roadW / 2, minPx + 6, roadW, unlockedPx - 12);
  ctx.fillRect(minPx + 6, centerPx - roadW / 2, unlockedPx - 12, roadW);

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.09)';
  ctx.lineWidth = 1;
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.moveTo(centerPx, minPx + 10);
  ctx.lineTo(centerPx, maxPx - 10);
  ctx.moveTo(minPx + 10, centerPx);
  ctx.lineTo(maxPx - 10, centerPx);
  ctx.stroke();
  ctx.setLineDash([]);

  // 3. ULTRA-CLEAN GRID (opacity 0.05 in normal view; crisp high-contrast in placement/move mode)
  ctx.strokeStyle = showSharpGrid
    ? 'rgba(56, 189, 248, 0.28)'
    : 'rgba(148, 163, 184, 0.05)';
  ctx.lineWidth = showSharpGrid ? 1 : 0.8;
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
    // Bold 2x2 sub-grid & cell intersection dots during placement/move mode
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
    ctx.lineWidth = 1.1;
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

  // 4. Perimeter frame + glowing tactical corner beacons
  ctx.strokeStyle = showSharpGrid ? 'rgba(56, 189, 248, 0.65)' : 'rgba(56, 189, 248, 0.34)';
  ctx.lineWidth = 2;
  ctx.strokeRect(minPx + 1, minPx + 1, unlockedPx - 2, unlockedPx - 2);

  // Subtle exterior perimeter warning bracket markers at the 4 corners
  const bracket = Math.min(24, cellPx * 0.9);
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 2.4;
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
    drawAviationBeacon(ctx, cx + dx * 5, cy + dy * 5, 2.5, '#38BDF8', time, (cx + cy) * 0.01);
  }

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
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, '#38BDF8', flash);
  const wallH = u * 0.15;

  // Main multi-tier Citadel hull
  const main = draw25DVolumeBox(
    ctx,
    fx + fw * 0.07,
    fy + fh * 0.06,
    fw * 0.86,
    fh * 0.88,
    wallH,
    {
      roofTop: '#475569',
      roofMid: '#334155',
      roofBot: '#1E293B',
      wallTop: '#243044',
      wallBot: '#0F172A',
      rim: '#38BDF8',
    },
    flash,
    {
      radius: 5,
      ribs: 4,
      gate: { widthRatio: 0.28, color: '#090F1D', glow: 'rgba(56, 189, 248, 0.7)' },
      windows: { count: 4, color: 'rgba(125, 211, 252, 0.72)' },
    }
  );

  // 4 Armored Corner Bastions with their own 2.5D south walls
  const bW = fw * 0.23;
  const bH = fh * 0.23;
  const bastions = [
    [fx + fw * 0.03, fy + fh * 0.03],
    [fx + fw * 0.74, fy + fh * 0.03],
    [fx + fw * 0.03, fy + fh * 0.72],
    [fx + fw * 0.74, fy + fh * 0.72],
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
        roofTop: '#64748B',
        roofMid: '#475569',
        roofBot: '#334155',
        wallTop: '#1E293B',
        wallBot: '#0B1220',
        rim: tier === 3 ? '#FACC15' : '#94A3B8',
      },
      flash,
      { radius: 3, ribs: 1, castShadow: true }
    );
    drawAviationBeacon(ctx, bx + bW * 0.5, by + bH * 0.28, Math.max(1.2, u * 0.025), i % 2 === 0 ? '#38BDF8' : '#F43F5E', time, i * 1.4);
  }

  // Helipad "H" on West deck
  const padX = main.rx + main.rw * 0.22;
  const padY = main.ry + main.rh * 0.52;
  const padR = u * 0.145;
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(padX, padY, padR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = Math.max(1.3, u * 0.03);
  ctx.beginPath();
  ctx.moveTo(padX - padR * 0.42, padY - padR * 0.45);
  ctx.lineTo(padX - padR * 0.42, padY + padR * 0.45);
  ctx.moveTo(padX + padR * 0.42, padY - padR * 0.45);
  ctx.lineTo(padX + padR * 0.42, padY + padR * 0.45);
  ctx.moveTo(padX - padR * 0.42, padY);
  ctx.lineTo(padX + padR * 0.42, padY);
  ctx.stroke();

  // Elevated Upper Command Deck + Glowing Central Reactor Dome
  const cx = main.rx + main.rw * 0.54;
  const cy = main.ry + main.rh * 0.48;
  const domeR = u * 0.23;
  draw25DCylinder(
    ctx,
    cx,
    cy,
    domeR,
    domeR * 0.85,
    u * 0.13,
    {
      wallLeft: '#1E293B',
      wallMid: '#475569',
      wallRight: '#0F172A',
      topLight: '#64748B',
      topDark: '#1E293B',
      rim: '#7DD3FC',
    },
    flash
  );

  const pulse = 0.78 + Math.sin(time * 3.2) * 0.22;
  const domeTopY = cy - u * 0.065;
  drawRadialBloom(ctx, cx, domeTopY, domeR * 1.4, 'rgba(224,242,254,0.9)', 'rgba(56,189,248,0.28)', pulse);

  const glassG = ctx.createRadialGradient(cx - domeR * 0.25, domeTopY - domeR * 0.25, 1, cx, domeTopY, domeR * 0.72);
  glassG.addColorStop(0, '#F0F9FF');
  glassG.addColorStop(0.45, '#38BDF8');
  glassG.addColorStop(1, '#0369A1');
  ctx.fillStyle = glassG;
  ctx.beginPath();
  ctx.ellipse(cx, domeTopY, domeR * 0.68, domeR * 0.56, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rotating Radar Dish on East upper deck
  const radX = main.rx + main.rw * 0.82;
  const radY = main.ry + main.rh * 0.28;
  ctx.save();
  ctx.translate(radX, radY);
  ctx.rotate(time * 1.35);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.20)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, u * 0.18, -0.45, 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#E2E8F0';
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(-u * 0.02, 0, u * 0.095, -Math.PI * 0.6, Math.PI * 0.6, true);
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
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, '#F59E0B', flash);

  // Open side yard with conveyor belt & stacked steel I-beams (Right 32%)
  const yardX = fx + fw * 0.65;
  const yardW = fw * 0.29;
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(yardX, fy + fh * 0.14, yardW, fh * 0.72);

  // Animated conveyor belt slats
  const beltOff = (time * 14) % 6;
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.2;
  for (let sy = fy + fh * 0.16 + beltOff; sy < fy + fh * 0.56; sy += 6) {
    ctx.beginPath();
    ctx.moveTo(yardX + 2, sy);
    ctx.lineTo(yardX + yardW - 2, sy);
    ctx.stroke();
  }
  // Glowing hot alloy ingots moving on belt
  const ingotY = fy + fh * 0.18 + ((time * 14) % (fh * 0.34));
  ctx.fillStyle = '#FB923C';
  ctx.fillRect(yardX + yardW * 0.22, ingotY, yardW * 0.56, Math.max(2.5, u * 0.07));

  // Stacked steel I-beams in lower yard
  for (let i = 0; i < 3; i++) {
    const by = fy + fh * 0.64 + i * Math.max(2.6, u * 0.068);
    ctx.fillStyle = i === 0 ? '#CBD5E1' : '#94A3B8';
    ctx.fillRect(yardX + 1.5, by, yardW - 3, Math.max(2, u * 0.048));
    ctx.fillStyle = '#475569';
    ctx.fillRect(yardX + 1.5, by + Math.max(1.2, u * 0.03), yardW - 3, 1);
  }

  // Main Industrial Hall (Left 62%) with visible dark south facade & blast bay
  const hall = draw25DVolumeBox(
    ctx,
    fx + fw * 0.06,
    fy + fh * 0.12,
    fw * 0.58,
    fh * 0.76,
    u * 0.2,
    {
      roofTop: '#64748B',
      roofMid: '#475569',
      roofBot: '#334155',
      wallTop: '#293548',
      wallBot: '#111827',
      rim: '#F59E0B',
    },
    flash,
    {
      radius: 3,
      ribs: 3,
      gate: { widthRatio: 0.44, color: '#1C1917', glow: 'rgba(251, 146, 60, 0.85)' },
      castShadow: true,
    }
  );

  // Sloped corrugated roof ridge & metallic skylight slats
  const ridgeX = hall.rx + hall.rw * 0.5;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fillRect(hall.rx + 2, hall.ry + 2, hall.rw * 0.48, hall.rh - 4);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.2;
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

  // 2 Heavy Cylindrical Smokestacks with animated rising smoke puffs
  const stackR = u * 0.09;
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
        wallLeft: '#334155',
        wallMid: '#94A3B8',
        wallRight: '#1E293B',
        topLight: '#475569',
        topDark: '#0F172A',
        rim: '#F59E0B',
      },
      flash
    );
    // Dark chimney flue bore
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.ellipse(sx, c.topY, stackR * 0.6, stackR * 0.44, 0, 0, Math.PI * 2);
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
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, '#C084FC', flash);

  // 2.5D Manifold Base Platform with south wall & glowing plasma conduits
  const base = draw25DVolumeBox(
    ctx,
    fx + fw * 0.08,
    fy + fh * 0.18,
    fw * 0.84,
    fh * 0.72,
    u * 0.17,
    {
      roofTop: '#3B3054',
      roofMid: '#26203B',
      roofBot: '#181429',
      wallTop: '#1E1A30',
      wallBot: '#0B0917',
      rim: '#A855F7',
    },
    flash,
    {
      radius: 4,
      ribs: 3,
      windows: { count: 3, color: 'rgba(216, 180, 254, 0.85)' },
      castShadow: true,
    }
  );

  // Connecting chrome collector pipes across the rear
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = Math.max(1.8, u * 0.055);
  ctx.beginPath();
  ctx.moveTo(base.rx + base.rw * 0.18, base.ry + base.rh * 0.32);
  ctx.lineTo(base.rx + base.rw * 0.82, base.ry + base.rh * 0.32);
  ctx.stroke();

  // 3 Tall Vertical Glass Cylinders filled with pulsing violet plasma
  const cylR = u * 0.115;
  const cylH = u * 0.34;
  const xs = [base.rx + base.rw * 0.2, base.rx + base.rw * 0.5, base.rx + base.rw * 0.8];
  const cy = base.ry + base.rh * 0.52;

  for (let i = 0; i < 3; i++) {
    const cx = xs[i];
    const pulse = 0.72 + Math.sin(time * 4.5 + i * 1.4) * 0.26;
    drawRadialBloom(ctx, cx, cy - cylH * 0.15, cylR * 2.1, 'rgba(216,180,254,0.65)', 'rgba(147,51,234,0.18)', pulse);

    // Lower metallic collar
    draw25DCylinder(
      ctx,
      cx,
      cy + cylH * 0.22,
      cylR * 1.06,
      cylR * 0.68,
      u * 0.08,
      {
        wallLeft: '#334155',
        wallMid: '#94A3B8',
        wallRight: '#1E293B',
        topLight: '#475569',
        topDark: '#1E293B',
        rim: '#C084FC',
      },
      flash
    );

    // Glowing glass violet plasma chamber
    const c = draw25DCylinder(
      ctx,
      cx,
      cy - cylH * 0.12,
      cylR * 0.92,
      cylR * 0.58,
      cylH * 0.75,
      {
        wallLeft: '#6B21A8',
        wallMid: '#E879F9',
        wallRight: '#7E22CE',
        topLight: '#F5D0FE',
        topDark: '#A855F7',
        rim: '#E9D5FF',
      },
      flash
    );

    // Glass specular vertical highlight stripe
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.fillRect(cx - cylR * 0.45, c.topY + 1, Math.max(1.2, cylR * 0.25), cylH * 0.62);

    // Metallic top cap
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.ellipse(cx, c.topY, cylR * 0.96, cylR * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#C084FC';
    ctx.lineWidth = 0.85;
    ctx.stroke();
  }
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
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, '#34D399', flash);

  // 2.5D Lab Sub-Structure with glowing green observation slits on south wall
  const base = draw25DVolumeBox(
    ctx,
    fx + fw * 0.08,
    fy + fh * 0.14,
    fw * 0.84,
    fh * 0.76,
    u * 0.17,
    {
      roofTop: '#2B423D',
      roofMid: '#1C2E2B',
      roofBot: '#12201E',
      wallTop: '#162724',
      wallBot: '#091311',
      rim: '#34D399',
    },
    flash,
    {
      radius: 6,
      ribs: 2,
      windows: { count: 3, color: 'rgba(52, 211, 153, 0.85)' },
      castShadow: true,
    }
  );

  // Geodesic Glass Bio-Dome perched on the roof
  const cx = base.rx + base.rw * 0.5;
  const cy = base.ry + base.rh * 0.48;
  const domeR = Math.min(base.rw, base.rh) * 0.44;
  const pulse = 0.78 + Math.sin(time * 3.8) * 0.22;

  // Dome base collar
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = '#10B981';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(cx, cy + domeR * 0.14, domeR * 1.04, domeR * 0.86, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Translucent emerald dome sphere
  const domeG = ctx.createRadialGradient(cx - domeR * 0.28, cy - domeR * 0.35, 1, cx, cy, domeR);
  domeG.addColorStop(0, 'rgba(209, 250, 229, 0.92)');
  domeG.addColorStop(0.38, 'rgba(52, 211, 153, 0.72)');
  domeG.addColorStop(0.8, 'rgba(6, 95, 70, 0.88)');
  domeG.addColorStop(1, 'rgba(6, 78, 59, 0.95)');
  ctx.fillStyle = flash ? '#FFFFFF' : domeG;
  ctx.beginPath();
  ctx.arc(cx, cy, domeR, 0, Math.PI * 2);
  ctx.fill();

  // Glowing inner core + orbiting nanite motes
  drawRadialBloom(ctx, cx, cy, domeR * 0.85, 'rgba(236,253,245,0.95)', 'rgba(16,185,129,0.28)', pulse);
  for (let i = 0; i < 4; i++) {
    const a = time * 2.2 + (i * Math.PI) / 2;
    const nx = cx + Math.cos(a) * domeR * 0.52;
    const ny = cy + Math.sin(a) * domeR * 0.36;
    ctx.fillStyle = '#A7F3D0';
    ctx.beginPath();
    ctx.arc(nx, ny, Math.max(1.2, u * 0.03), 0, Math.PI * 2);
    ctx.fill();
  }

  // Geodesic glass structural steel ribs
  ctx.strokeStyle = 'rgba(203, 213, 225, 0.42)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(cx, cy, domeR * 0.46, domeR, 0, 0, Math.PI * 2);
  ctx.moveTo(cx - domeR, cy);
  ctx.quadraticCurveTo(cx, cy + domeR * 0.38, cx + domeR, cy);
  ctx.stroke();

  // Crisp top-left glass specular crescent
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, domeR * 0.78, -Math.PI * 0.82, -Math.PI * 0.42);
  ctx.stroke();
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
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, '#22D3EE', flash);
  const cx = fx + fw / 2;
  const cy = fy + fh / 2;

  // 4 High-Voltage Corner Insulator Pylons (2.5D cylinders)
  const pR = u * 0.095;
  const pOff = fw * 0.34;
  for (const [dx, dy] of [
    [-pOff, -pOff],
    [pOff, -pOff],
    [-pOff, pOff],
    [pOff, pOff],
  ]) {
    const px = cx + dx;
    const py = cy + dy;
    const c = draw25DCylinder(
      ctx,
      px,
      py,
      pR,
      pR * 0.78,
      u * 0.16,
      {
        wallLeft: '#1E293B',
        wallMid: '#64748B',
        wallRight: '#0F172A',
        topLight: '#CBD5E1',
        topDark: '#475569',
        rim: '#38BDF8',
      },
      flash
    );
    // Copper high-voltage ring
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(px, c.topY + u * 0.05, pR * 1.05, pR * 0.7, 0, 0, Math.PI);
    ctx.stroke();
  }

  // Central Circular 2.5D Tokamak Ring Housing
  const rOut = Math.min(fw, fh) * 0.38;
  const tok = draw25DCylinder(
    ctx,
    cx,
    cy,
    rOut,
    rOut * 0.86,
    u * 0.17,
    {
      wallLeft: '#162033',
      wallMid: '#3B4D68',
      wallRight: '#0F172A',
      topLight: '#475569',
      topDark: '#1E293B',
      rim: '#22D3EE',
    },
    flash
  );

  // Recessed Plasma Tokamak Well
  const topY = tok.topY;
  ctx.fillStyle = '#040B16';
  ctx.beginPath();
  ctx.ellipse(cx, topY, rOut * 0.74, rOut * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();

  // Spinning Cyan-Turquoise Energy Core & Torus Arcs
  const pulse = 0.78 + Math.sin(time * 5.2) * 0.22;
  drawRadialBloom(ctx, cx, topY, rOut * 1.15, 'rgba(207,250,254,0.95)', 'rgba(6,182,212,0.32)', pulse);

  ctx.save();
  ctx.translate(cx, topY);
  ctx.scale(1, 0.84);
  ctx.rotate(time * 2.4);
  ctx.strokeStyle = '#22D3EE';
  ctx.lineWidth = Math.max(2.2, u * 0.065);
  ctx.setLineDash([rOut * 0.45, rOut * 0.24]);
  ctx.beginPath();
  ctx.arc(0, 0, rOut * 0.52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Inner bright fusion sphere
  ctx.fillStyle = '#ECFEFF';
  ctx.beginPath();
  ctx.ellipse(cx, topY, rOut * 0.26, rOut * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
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
        roofBot: '#1E293B',
        wallTop: '#243044',
        wallBot: '#0F172A',
        rim: '#F59E0B',
      },
      flash,
      { radius: 3, ribs: 3, gate: { widthRatio: 0.36, color: '#0B1120' } }
    );

    // Open cargo recess on roof revealing stacked alloy bars/crates
    const innerX = bay.rx + bay.rw * 0.1;
    const innerY = bay.ry + bay.rh * 0.12;
    const innerW = bay.rw * 0.8;
    const innerH = bay.rh * 0.76;
    ctx.fillStyle = '#0B1220';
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
          roofTop: '#FBBF24',
          roofMid: '#D97706',
          roofBot: '#B45309',
          wallTop: '#92400E',
          wallBot: '#451A03',
          rim: '#FDE68A',
        },
        flash,
        { radius: 1.5, ribs: 0 }
      );
    }
    return;
  }

  // Pressurized Horizontal/Vertical Cryo Tanks for Plasma / Nanite / Energy Storage
  const rack = draw25DVolumeBox(
    ctx,
    fx + fw * 0.08,
    fy + fh * 0.14,
    fw * 0.84,
    fh * 0.74,
    u * 0.15,
    {
      roofTop: '#334155',
      roofMid: '#1E293B',
      roofBot: '#0F172A',
      wallTop: '#1A2438',
      wallBot: '#0A0F1C',
      rim: accent,
    },
    flash,
    { radius: 4, ribs: 2, castShadow: true }
  );

  const count = defId === 'nanite_bunker' ? 3 : 2;
  const tankW = (rack.rw * 0.78) / count - 2;
  const tankH = rack.rh * 0.72;
  const pulse = 0.8 + Math.sin(time * 3.5) * 0.18;
  const liquidColor =
    defId === 'plasma_storage'
      ? `rgba(192, 132, 252, ${pulse})`
      : defId === 'nanite_bunker'
        ? `rgba(52, 211, 153, ${pulse})`
        : `rgba(45, 212, 191, ${pulse})`;

  for (let i = 0; i < count; i++) {
    const tx = rack.rx + rack.rw * 0.11 + i * (tankW + 3);
    const ty = rack.ry + rack.rh * 0.14;

    // Tank steel cradle
    ctx.fillStyle = '#090F1D';
    roundRectPath(ctx, tx, ty, tankW, tankH, 4);
    ctx.fill();

    // Dynamic liquid fill bar inside pressurized window
    const fillH = Math.max(3, (tankH - 4) * ratio);
    ctx.fillStyle = liquidColor;
    roundRectPath(ctx, tx + 2, ty + tankH - 2 - fillH, tankW - 4, fillH, 2.5);
    ctx.fill();

    // Specular glass glare stripe + steel straps
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.fillRect(tx + 3, ty + 3, Math.max(1.2, tankW * 0.18), tankH - 6);
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.1;
    roundRectPath(ctx, tx, ty, tankW, tankH, 4);
    ctx.stroke();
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
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, '#F97316', flash);

  // Massive Armored Foundry Hangar with visible south blast facade
  const hall = draw25DVolumeBox(
    ctx,
    fx + fw * 0.06,
    fy + fh * 0.08,
    fw * 0.88,
    fh * 0.84,
    u * 0.2,
    {
      roofTop: '#475569',
      roofMid: '#334155',
      roofBot: '#1E293B',
      wallTop: '#262F3F',
      wallBot: '#0F172A',
      rim: '#F97316',
    },
    flash,
    {
      radius: 4,
      ribs: 4,
      gate: { widthRatio: 0.42, color: '#1C110C', glow: 'rgba(251, 146, 60, 0.92)' },
      castShadow: true,
    }
  );

  // Open Molten Furnace Pit inside retracted sliding armored roof doors
  const pitX = hall.rx + hall.rw * 0.16;
  const pitY = hall.ry + hall.rh * 0.22;
  const pitW = hall.rw * 0.68;
  const pitH = hall.rh * 0.56;
  const cx = pitX + pitW / 2;
  const cy = pitY + pitH / 2;
  const pulse = 0.78 + Math.sin(time * 5.4) * 0.22;

  ctx.fillStyle = '#180B07';
  roundRectPath(ctx, pitX, pitY, pitW, pitH, 3);
  ctx.fill();

  drawRadialBloom(ctx, cx, cy, Math.max(pitW, pitH) * 0.68, 'rgba(254,215,170,0.95)', 'rgba(234,88,12,0.42)', pulse);

  // Sliding armored roof doors (north & south retracted panels)
  ctx.fillStyle = '#64748B';
  ctx.fillRect(hall.rx + hall.rw * 0.08, hall.ry + 2, hall.rw * 0.84, hall.rh * 0.16);
  ctx.fillRect(hall.rx + hall.rw * 0.08, hall.ry + hall.rh * 0.82, hall.rw * 0.84, hall.rh * 0.15);

  // Forging anvil silhouette in molten pit
  ctx.fillStyle = flash ? '#FFFFFF' : '#CBD5E1';
  ctx.strokeStyle = '#F97316';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - u * 0.17, cy - u * 0.05);
  ctx.lineTo(cx + u * 0.18, cy - u * 0.05);
  ctx.lineTo(cx + u * 0.11, cy + u * 0.04);
  ctx.lineTo(cx + u * 0.13, cy + u * 0.12);
  ctx.lineTo(cx - u * 0.13, cy + u * 0.12);
  ctx.lineTo(cx - u * 0.1, cy + u * 0.04);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Articulated Robotic Manipulator Arm moving over the anvil
  const swing = Math.sin(time * 3.1) * u * 0.06;
  ctx.strokeStyle = '#FDBA74';
  ctx.lineWidth = Math.max(2, u * 0.055);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hall.rx + hall.rw * 0.12, cy - u * 0.12);
  ctx.lineTo(cx - u * 0.1 + swing * 0.5, cy - u * 0.16);
  ctx.lineTo(cx + swing, cy - u * 0.03);
  ctx.stroke();

  // Welding spark flash at manipulator tip
  if (Math.sin(time * 14) > 0.3) {
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(cx + swing, cy - u * 0.03, Math.max(1.6, u * 0.045), 0, Math.PI * 2);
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
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, '#38BDF8', flash);

  // High-Tech Light Silver-Slate 2.5D Lab Complex with panoramic cyan south windows
  const lab = draw25DVolumeBox(
    ctx,
    fx + fw * 0.07,
    fy + fh * 0.1,
    fw * 0.86,
    fh * 0.82,
    u * 0.19,
    {
      roofTop: '#CBD5E1',
      roofMid: '#94A3B8',
      roofBot: '#64748B',
      wallTop: '#475569',
      wallBot: '#1E293B',
      rim: '#7DD3FC',
    },
    flash,
    {
      radius: 5,
      ribs: 2,
      windows: { count: 4, color: 'rgba(56, 189, 248, 0.92)' },
      castShadow: true,
    }
  );

  // Dark glass skylight atrium in roof center
  const cx = lab.rx + lab.rw * 0.5;
  const cy = lab.ry + lab.rh * 0.48;
  const skyR = Math.min(lab.rw, lab.rh) * 0.36;
  ctx.fillStyle = '#082F49';
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.ellipse(cx, cy, skyR * 1.1, skyR * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Floating animated 3D Hologram above the glass skylight
  const hoverY = cy - u * 0.06 + Math.sin(time * 3.4) * u * 0.035;
  drawRadialBloom(ctx, cx, hoverY, skyR * 1.4, 'rgba(224,242,254,0.85)', 'rgba(139,92,246,0.28)', 0.9);

  // Rotating orbital holo-rings
  ctx.save();
  ctx.translate(cx, hoverY);
  ctx.rotate(time * 1.6);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(0, 0, skyR * 0.78, skyR * 0.32, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.rotate(Math.PI / 2);
  ctx.strokeStyle = 'rgba(192, 132, 252, 0.75)';
  ctx.beginPath();
  ctx.ellipse(0, 0, skyR * 0.78, skyR * 0.32, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Glowing holographic crystal core
  const dr = u * 0.125;
  ctx.fillStyle = '#E0F2FE';
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(cx, hoverY - dr * 1.2);
  ctx.lineTo(cx + dr * 0.8, hoverY);
  ctx.lineTo(cx, hoverY + dr * 1.2);
  ctx.lineTo(cx - dr * 0.8, hoverY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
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
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, '#FACC15', flash);

  // Flight Deck Tarmac with yellow-black hazard striping along south edge
  const deckX = fx + fw * 0.08;
  const deckY = fy + fh * 0.44;
  const deckW = fw * 0.84;
  const deckH = fh * 0.46;
  ctx.fillStyle = '#0F172A';
  roundRectPath(ctx, deckX, deckY, deckW, deckH, 3);
  ctx.fill();

  const stripeH = Math.max(2.6, fh * 0.085);
  const sy = deckY + deckH - stripeH;
  ctx.fillStyle = '#111827';
  ctx.fillRect(deckX, sy, deckW, stripeH);
  ctx.fillStyle = '#FACC15';
  const segW = deckW / 8;
  for (let i = 0; i < 8; i += 2) {
    ctx.fillRect(deckX + i * segW, sy, segW, stripeH);
  }

  // North Armored Hangar Bay Building with open south blast bay doors
  draw25DVolumeBox(
    ctx,
    fx + fw * 0.08,
    fy + fh * 0.06,
    fw * 0.84,
    fh * 0.46,
    u * 0.16,
    {
      roofTop: '#475569',
      roofMid: '#334155',
      roofBot: '#1E293B',
      wallTop: '#243044',
      wallBot: '#0F172A',
      rim: '#94A3B8',
    },
    flash,
    {
      radius: 3,
      ribs: 2,
      gate: { widthRatio: 0.58, color: '#030712', glow: 'rgba(56, 189, 248, 0.7)' },
      castShadow: true,
    }
  );

  // Parked Sleek Recon Drone on Launch Pad
  const cx = fx + fw * 0.5;
  const dy = deckY + deckH * 0.44 + Math.sin(time * 2.8) * 0.8;
  // Drone shadow
  ctx.fillStyle = 'rgba(2, 6, 23, 0.65)';
  ctx.beginPath();
  ctx.ellipse(cx + 2, dy + u * 0.08, u * 0.17, u * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();

  // Thruster glow
  drawRadialBloom(ctx, cx, dy + u * 0.11, u * 0.14, 'rgba(186,230,253,0.9)', 'rgba(56,189,248,0.2)', 0.85);

  ctx.fillStyle = flash ? '#FFFFFF' : '#E2E8F0';
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.moveTo(cx, dy - u * 0.17);
  ctx.lineTo(cx + u * 0.2, dy + u * 0.08);
  ctx.lineTo(cx + u * 0.06, dy + u * 0.05);
  ctx.lineTo(cx, dy + u * 0.13);
  ctx.lineTo(cx - u * 0.06, dy + u * 0.05);
  ctx.lineTo(cx - u * 0.2, dy + u * 0.08);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cockpit visor
  ctx.fillStyle = '#0EA5E9';
  ctx.beginPath();
  ctx.ellipse(cx, dy - u * 0.04, u * 0.035, u * 0.06, 0, 0, Math.PI * 2);
  ctx.fill();

  drawAviationBeacon(ctx, fx + fw * 0.15, fy + fh * 0.14, 1.5, '#FACC15', time, 0);
  drawAviationBeacon(ctx, fx + fw * 0.85, fy + fh * 0.14, 1.5, '#38BDF8', time, 1.5);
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
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, '#34D399', flash);

  const box = draw25DVolumeBox(
    ctx,
    fx + fw * 0.08,
    fy + fh * 0.1,
    fw * 0.84,
    fh * 0.8,
    u * 0.17,
    {
      roofTop: '#3B4B5E',
      roofMid: '#263445',
      roofBot: '#192434',
      wallTop: '#1B2738',
      wallBot: '#0C1420',
      rim: '#34D399',
    },
    flash,
    {
      radius: 4,
      ribs: 2,
      gate: { widthRatio: 0.36, color: '#064E3B', glow: 'rgba(52, 211, 153, 0.85)' },
      castShadow: true,
    }
  );

  const cx = box.rx + box.rw * 0.5;
  const cy = box.ry + box.rh * 0.5;
  const r = Math.min(box.rw, box.rh) * 0.36;

  ctx.fillStyle = '#09131F';
  ctx.strokeStyle = '#10B981';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const arm = r * 0.58;
  const th = Math.max(2.2, r * 0.28);
  ctx.fillStyle = '#34D399';
  ctx.fillRect(cx - arm, cy - th / 2, arm * 2, th);
  ctx.fillRect(cx - th / 2, cy - arm, th, arm * 2);

  // Orbiting mini repair drone
  const a = time * 2.2;
  const dx = cx + Math.cos(a) * r * 1.05;
  const dy = cy + Math.sin(a) * r * 0.72;
  ctx.fillStyle = '#E2E8F0';
  ctx.strokeStyle = '#34D399';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(dx, dy, Math.max(2, u * 0.06), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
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
  const tierColor = isGate ? '#A855F7' : level >= 10 ? '#FACC15' : level >= 5 ? '#38BDF8' : '#22D3EE';
  const pulse = 0.75 + Math.sin(time * 4.2) * 0.22;

  const cx = x + w / 2;
  const cy = y + h / 2;
  const wallThick = Math.max(6, Math.min(w, h) * 0.44);
  const wallH = Math.max(3.5, Math.min(w, h) * 0.22);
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

  // 2. Horizontal extruded 2.5D barrier span (with dark south face + metallic top + energy strip)
  if (left || right) {
    const sx = left ? x : cx - wallThick * 0.5;
    const sw = (left ? w / 2 : wallThick * 0.5) + (right ? w / 2 : wallThick * 0.5);

    // Dark shaded south wall face
    ctx.fillStyle = flash ? '#CBD5E1' : '#131D2E';
    ctx.fillRect(sx, topY + wallThick * 0.68, sw, wallH);
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.85)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(sx, topY + wallThick * 0.68, sw, wallH);

    // Metallic beveled top armor ridge
    ctx.fillStyle = flash ? '#FFFFFF' : '#334155';
    ctx.fillRect(sx, topY, sw, wallThick * 0.68);
    ctx.fillStyle = 'rgba(241, 245, 249, 0.22)';
    ctx.fillRect(sx, topY, sw, 1.1);

    // Crisp glowing thin energy strip along top center
    ctx.fillStyle = tierColor;
    ctx.globalAlpha = pulse;
    ctx.fillRect(sx, topY + wallThick * 0.24, sw, Math.max(1.8, wallThick * 0.2));
    ctx.globalAlpha = 1;
  }

  // 3. Vertical extruded 2.5D barrier span
  if (up || down) {
    const sy = up ? y : topY;
    const sh = (up ? topY - y : 0) + (down ? y + h - topY : wallThick * 0.68);

    // Dark side shading + metallic top
    ctx.fillStyle = flash ? '#FFFFFF' : '#334155';
    ctx.fillRect(cx - wallThick * 0.44, sy, wallThick * 0.88, sh);
    ctx.fillStyle = '#131D2E';
    ctx.fillRect(cx + wallThick * 0.28, sy, wallThick * 0.16, sh);

    // Vertical energy strip
    ctx.fillStyle = tierColor;
    ctx.globalAlpha = pulse;
    ctx.fillRect(cx - Math.max(1, wallThick * 0.11), sy, Math.max(1.8, wallThick * 0.22), sh);
    ctx.globalAlpha = 1;
  }

  // 4. Sturdy Metallic Corner / Junction Pillar Post (with visible 2.5D south wall)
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
      roofTop: '#64748B',
      roofMid: '#475569',
      roofBot: '#334155',
      wallTop: '#1E293B',
      wallBot: '#0B1120',
      rim: tierColor,
    },
    flash,
    { radius: 2, ribs: 0 }
  );

  // Glowing node cap on top of post
  ctx.fillStyle = tierColor;
  ctx.beginPath();
  ctx.arc(cx, cy - postH * 0.28, Math.max(1.6, postW * 0.18), 0, Math.PI * 2);
  ctx.fill();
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
      ? '#F59E0B'
      : defId === 'hero_post_valkyrie'
        ? '#E879F9'
        : '#34D399';
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, accent, flash);

  // Elevated 2.5D Command Deployment Pad
  const pad = draw25DVolumeBox(
    ctx,
    fx + fw * 0.1,
    fy + fh * 0.12,
    fw * 0.8,
    fh * 0.76,
    u * 0.13,
    {
      roofTop: '#334155',
      roofMid: '#1E293B',
      roofBot: '#0F172A',
      wallTop: '#162033',
      wallBot: '#090F1D',
      rim: accent,
    },
    flash,
    { radius: 5, ribs: 2, castShadow: true }
  );

  const cx = pad.rx + pad.rw / 2;
  const cy = pad.ry + pad.rh / 2;
  const pulse = 0.72 + Math.sin(time * 3.4) * 0.24;

  drawRadialBloom(ctx, cx, cy, u * 0.36, accent, 'rgba(0,0,0,0)', pulse * 0.45);

  ctx.fillStyle = '#091020';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.4;
  drawPolygon(ctx, cx, cy, u * 0.24, 6, Math.PI / 6);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#FEF08A';
  ctx.fillStyle = accent;
  ctx.lineWidth = 1.2;
  if (defId === 'hero_post_titan') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - u * 0.13);
    ctx.lineTo(cx + u * 0.11, cy - u * 0.05);
    ctx.lineTo(cx + u * 0.08, cy + u * 0.08);
    ctx.lineTo(cx, cy + u * 0.13);
    ctx.lineTo(cx - u * 0.08, cy + u * 0.08);
    ctx.lineTo(cx - u * 0.11, cy - u * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (defId === 'hero_post_valkyrie') {
    ctx.beginPath();
    ctx.arc(cx, cy, u * 0.1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - u * 0.15, cy);
    ctx.lineTo(cx + u * 0.15, cy);
    ctx.moveTo(cx, cy - u * 0.15);
    ctx.lineTo(cx, cy + u * 0.15);
    ctx.stroke();
  } else {
    const arm = u * 0.12;
    const th = u * 0.055;
    ctx.fillRect(cx - arm, cy - th / 2, arm * 2, th);
    ctx.fillRect(cx - th / 2, cy - arm, th, arm * 2);
  }

  // 4 Golden corner tactical beacons
  drawAviationBeacon(ctx, pad.rx + 4, pad.ry + 4, 1.5, '#FACC15', time, 0);
  drawAviationBeacon(ctx, pad.rx + pad.rw - 4, pad.ry + 4, 1.5, '#FACC15', time, 1.5);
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
