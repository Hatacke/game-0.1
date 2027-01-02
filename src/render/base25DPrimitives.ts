import { GridStructureId } from '../types/game';

export type RenderableStructureId = GridStructureId;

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
  expeditionActive?: boolean;
  mastery?: { lv10?: boolean; lv15?: boolean };
  showLevelBadge?: boolean;
  isGhost?: boolean;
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
    g.addColorStop(0, flash ? '#FFFFFF' : '#384B6B');
    g.addColorStop(0.55, flash ? '#FFFFFF' : '#26354F');
    g.addColorStop(1, flash ? '#FFFFFF' : '#172338');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(148, 197, 255, 0.36)';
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
  slabGrad.addColorStop(0, flash ? '#FFFFFF' : '#384B6B');
  slabGrad.addColorStop(0.5, flash ? '#FFFFFF' : '#26354F');
  slabGrad.addColorStop(1, flash ? '#FFFFFF' : '#172338');
  ctx.fillStyle = slabGrad;
  roundRectPath(ctx, fx, fy, fw, fh, rad);
  ctx.fill();

  // Crisp bevel outline & top specular edge
  ctx.strokeStyle = 'rgba(148, 197, 255, 0.34)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(241, 245, 249, 0.24)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(fx + rad, fy + 0.8);
  ctx.lineTo(fx + fw - rad, fy + 0.8);
  ctx.stroke();

  // Subtle corner rivets/bolts
  const boltOff = Math.max(3, u * 0.085);
  const boltR = Math.max(1.0, u * 0.024);
  ctx.fillStyle = '#7C93B0';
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

  // Category-coded technical corner ticks
  const tick = Math.max(2.8, u * 0.095);
  ctx.strokeStyle = accentColor;
  ctx.globalAlpha *= 0.6;
  ctx.lineWidth = 1.2;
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

  ctx.strokeStyle = colors.rim ?? 'rgba(148, 184, 218, 0.48)';
  ctx.lineWidth = 1.05;
  ctx.stroke();

  // Sharp top-edge specular light reflection (lifts roof 15-20% lighter)
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.42)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(x + rad, y + 0.9);
  ctx.lineTo(x + w - rad, y + 0.9);
  ctx.stroke();

  // Crisp south roof overhang edge line separating roof from wall
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.22)';
  ctx.lineWidth = 0.9;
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

  // Top armored deck (lighter cool titanium-steel so defense turrets pop against dark ground)
  const topGrad = ctx.createLinearGradient(cx - r, topCy - r, cx + r, topCy + r);
  topGrad.addColorStop(0, flash ? '#FFFFFF' : '#5E7593');
  topGrad.addColorStop(0.5, flash ? '#FFFFFF' : '#435773');
  topGrad.addColorStop(1, flash ? '#FFFFFF' : '#2B3B52');
  ctx.fillStyle = topGrad;
  drawPolygon(ctx, cx, topCy, r, sides, rot);
  ctx.fill();

  // Crisp titanium bevel rim
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1.15;
  ctx.stroke();

  // Inner recessed turret ring with subtle weapon accent collar
  ctx.fillStyle = '#0D1526';
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.36)';
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.arc(cx, topCy, r * 0.68, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Contrasting weapon-role accent arc on top rim + front south bevel stripe
  ctx.strokeStyle = accent;
  ctx.globalAlpha *= 0.72;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, topCy, r * 0.74, -Math.PI * 0.78, -Math.PI * 0.22);
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.9;
  ctx.fillRect(cx - r * 0.3, botCy + r * 0.5, r * 0.6, Math.max(1.8, wallH * 0.26));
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
  tier: 1 | 2 | 3,
  mastery?: { lv10?: boolean; lv15?: boolean }
) {
  const hasLv10 = Boolean(mastery?.lv10);
  const hasLv15 = Boolean(mastery?.lv15);
  const label = `Ур.${level}`;
  const fontSize = Math.max(9.5, Math.min(10.5, Math.round(u * 0.25)));
  const tagH = Math.max(13, fontSize + 3.5);
  const tagW = Math.max(tagH * 1.8, label.length * fontSize * 0.6 + 7);
  const tx = x + w - tagW - 1.5;
  const ty = y + h - tagH - 1.5;

  // Subtle layered golden aura ring for Lv.15 Omega Mastery (zero shadowBlur)
  if (hasLv15) {
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.36)';
    ctx.lineWidth = 2.6;
    roundRectPath(ctx, tx - 0.5, ty - 0.5, tagW + 1, tagH + 1, 3.5);
    ctx.stroke();
  }

  ctx.fillStyle = hasLv15 ? 'rgba(28, 19, 6, 0.93)' : 'rgba(6, 10, 20, 0.90)';
  roundRectPath(ctx, tx, ty, tagW, tagH, 3);
  ctx.fill();

  ctx.strokeStyle = hasLv15
    ? '#FACC15'
    : hasLv10
      ? 'rgba(192, 132, 252, 0.92)'
      : tier === 3
        ? '#FACC15'
        : role === 'economy'
          ? 'rgba(245, 158, 11, 0.72)'
          : role === 'defense'
            ? 'rgba(56, 189, 248, 0.75)'
            : 'rgba(192, 132, 252, 0.75)';
  ctx.lineWidth = hasLv15 ? 1.25 : hasLv10 ? 1.05 : 0.85;
  ctx.stroke();

  ctx.fillStyle = hasLv15 || tier === 3 ? '#FEF08A' : hasLv10 ? '#E9D5FF' : '#F1F5F9';
  ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, tx + tagW / 2, ty + tagH / 2 + 0.4);

  // Small crisp 4-point star/diamond at top-left corner of level badge when Lv.10 or Lv.15 active
  if (hasLv10 || hasLv15) {
    const sx = tx + 0.5;
    const sy = ty + 0.5;
    const rOuter = Math.max(3.2, Math.min(4.8, tagH * 0.34));
    const rInner = rOuter * 0.42;

    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? rOuter : rInner;
      const px = sx + Math.cos(ang) * rad;
      const py = sy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();

    ctx.fillStyle = hasLv15 ? '#FDE047' : '#C084FC';
    ctx.fill();
    ctx.strokeStyle = hasLv15 ? '#D97706' : '#22D3EE';
    ctx.lineWidth = 0.85;
    ctx.stroke();
  }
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

  // 1. Outer locked zone (darker cool slate so the sunlit unlocked base deck pops out cleanly)
  if (isCombat) {
    ctx.fillStyle = '#0B1222';
    ctx.fillRect(0, 0, worldPx, worldPx);
  } else {
    const outerGrad = ctx.createLinearGradient(0, 0, worldPx, worldPx);
    outerGrad.addColorStop(0, '#1B2945');
    outerGrad.addColorStop(1, '#131E34');
    ctx.fillStyle = outerGrad;
    ctx.fillRect(0, 0, worldPx, worldPx);
  }

  // Outer structural slate plates (outside unlocked perimeter)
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
        ctx.fillStyle = isCombat ? 'rgba(23, 37, 72, 0.42)' : 'rgba(34, 52, 86, 0.36)';
        ctx.fillRect(x0 + 2, y0 + 2, blockPx - 4, blockPx - 4);
      } else if (hash % 5 === 0) {
        ctx.fillStyle = isCombat ? 'rgba(37, 57, 102, 0.22)' : 'rgba(48, 72, 114, 0.22)';
        ctx.fillRect(x0 + 3, y0 + 3, blockPx - 6, blockPx - 6);
      }
      ctx.strokeStyle = isCombat ? 'rgba(30, 48, 86, 0.48)' : 'rgba(148, 184, 232, 0.08)';
      ctx.lineWidth = 0.85;
      ctx.strokeRect(x0 + 0.5, y0 + 0.5, blockPx - 1, blockPx - 1);
    }
  }

  // 2. Unlocked outpost sunlit lunar orbital deck / light regolith slate (high contrast under dark-metal 2.5D buildings)
  const deckGrad = ctx.createRadialGradient(
    centerPx,
    centerPx,
    unlockedPx * 0.04,
    centerPx,
    centerPx,
    unlockedPx * 0.78
  );
  if (isCombat) {
    deckGrad.addColorStop(0, '#1D3052');
    deckGrad.addColorStop(0.5, '#162542');
    deckGrad.addColorStop(1, '#101B33');
  } else {
    deckGrad.addColorStop(0, '#465F88');
    deckGrad.addColorStop(0.48, '#3B5278');
    deckGrad.addColorStop(1, '#2C3F61');
  }
  ctx.fillStyle = deckGrad;
  ctx.fillRect(minPx, minPx, unlockedPx, unlockedPx);

  // Soft diagonal sunlight from top-left across the entire deck (1 light radial gradient, 0 ctx.shadowBlur)
  if (!isCombat) {
    const sunGrad = ctx.createRadialGradient(
      minPx + unlockedPx * 0.2,
      minPx + unlockedPx * 0.18,
      unlockedPx * 0.02,
      minPx + unlockedPx * 0.32,
      minPx + unlockedPx * 0.3,
      unlockedPx * 0.86
    );
    sunGrad.addColorStop(0, 'rgba(235, 246, 255, 0.13)');
    sunGrad.addColorStop(0.45, 'rgba(191, 224, 255, 0.05)');
    sunGrad.addColorStop(1, 'rgba(191, 224, 255, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(minPx, minPx, unlockedPx, unlockedPx);
  }

  // Subtle matte 2x2 orbital deck plates (opacity 0.08–0.10 seams so grid never slices through buildings)
  for (let gy = bounds.min; gy <= bounds.max; gy += 2) {
    for (let gx = bounds.min; gx <= bounds.max; gx += 2) {
      const pw = Math.min(2, bounds.max - gx + 1) * cellPx;
      const ph = Math.min(2, bounds.max - gy + 1) * cellPx;
      const x0 = gx * cellPx;
      const y0 = gy * cellPx;
      const checker = ((gx + gy) >> 1) & 1;

      ctx.fillStyle = checker
        ? isCombat
          ? 'rgba(148, 197, 255, 0.025)'
          : 'rgba(235, 245, 255, 0.042)'
        : isCombat
          ? 'rgba(5, 10, 26, 0.055)'
          : 'rgba(12, 22, 42, 0.055)';
      ctx.fillRect(x0 + 1, y0 + 1, pw - 2, ph - 2);

      // Subtle 2x2 plate seam
      ctx.strokeStyle = isCombat ? 'rgba(96, 165, 250, 0.07)' : 'rgba(226, 240, 255, 0.088)';
      ctx.lineWidth = 0.85;
      ctx.strokeRect(x0 + 0.5, y0 + 0.5, pw - 1, ph - 1);
    }
  }

  // Refined service avenues (North, South, East, West) subtly integrated into the lunar deck
  const roadW = cellPx * 1.25;
  ctx.fillStyle = isCombat ? 'rgba(30, 52, 92, 0.28)' : 'rgba(24, 38, 64, 0.14)';
  ctx.fillRect(centerPx - roadW / 2, minPx + 6, roadW, unlockedPx - 12);
  ctx.fillRect(minPx + 6, centerPx - roadW / 2, unlockedPx - 12, roadW);

  ctx.strokeStyle = isCombat ? 'rgba(56, 189, 248, 0.2)' : 'rgba(214, 236, 255, 0.16)';
  ctx.lineWidth = 1;
  ctx.setLineDash([6, 10]);
  ctx.beginPath();
  ctx.moveTo(centerPx, minPx + 10);
  ctx.lineTo(centerPx, maxPx - 10);
  ctx.moveTo(minPx + 10, centerPx);
  ctx.lineTo(maxPx - 10, centerPx);
  ctx.stroke();
  ctx.setLineDash([]);

  // 3. Sharp 1x1 tactical grid ONLY while placing or moving buildings (hidden in normal view!)
  if (showSharpGrid) {
    ctx.strokeStyle = 'rgba(214, 238, 255, 0.30)';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    for (let i = bounds.min; i <= bounds.max + 1; i++) {
      const p = i * cellPx + 0.5;
      ctx.moveTo(p, minPx);
      ctx.lineTo(p, maxPx);
      ctx.moveTo(minPx, p);
      ctx.lineTo(maxPx, p);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(125, 211, 252, 0.44)';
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

  // 4. Crisp bright perimeter deck border separating unlocked sunlit base from darker outer zone
  ctx.strokeStyle = showSharpGrid
    ? 'rgba(125, 211, 252, 0.85)'
    : isCombat
      ? 'rgba(56, 189, 248, 0.42)'
      : 'rgba(198, 226, 255, 0.52)';
  ctx.lineWidth = 2;
  ctx.strokeRect(minPx + 1, minPx + 1, unlockedPx - 2, unlockedPx - 2);

  // Inner thin light-slate bevel rail
  ctx.strokeStyle = isCombat ? 'rgba(45, 212, 191, 0.16)' : 'rgba(235, 246, 255, 0.18)';
  ctx.lineWidth = 1;
  ctx.strokeRect(minPx + 5, minPx + 5, unlockedPx - 10, unlockedPx - 10);

  // Mid-edge tactical guide ticks
  const midTick = Math.min(14, cellPx * 0.45);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(centerPx - midTick, minPx + 1);
  ctx.lineTo(centerPx + midTick, minPx + 1);
  ctx.moveTo(centerPx - midTick, maxPx - 1);
  ctx.lineTo(centerPx + midTick, maxPx - 1);
  ctx.moveTo(minPx + 1, centerPx - midTick);
  ctx.lineTo(minPx + 1, centerPx + midTick);
  ctx.moveTo(maxPx - 1, centerPx - midTick);
  ctx.lineTo(maxPx - 1, centerPx + midTick);
  ctx.stroke();

  const bracket = Math.min(22, cellPx * 0.85);
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 2.2;
  const corners: [number, number, number, number][] = [
    [minPx, minPx, 1, 1],
    [maxPx, minPx, -1, 1],
    [minPx, maxPx, 1, -1],
    [maxPx, maxPx, -1, -1],
  ];
  for (let i = 0; i < corners.length; i++) {
    const [cx, cy, dx, dy] = corners[i];
    ctx.beginPath();
    ctx.moveTo(cx + dx * bracket, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * bracket);
    ctx.stroke();

    // Subtle pulsing turquoise corner beacon
    const bx = cx + dx * 6;
    const by = cy + dy * 6;
    drawRadialBloom(ctx, bx, by, 14, 'rgba(56, 189, 248, 0.36)', 'rgba(45, 212, 191, 0.08)', 0.75);
    drawAviationBeacon(ctx, bx, by, 3.0, '#67E8F9', time, i * 1.4);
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
  flash: boolean,
  specId?: 'a' | 'b',
  level = 1
) {
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, '#FBBF24', flash);
  const wallH = u * 0.16;

  // Main monumental armored Citadel bunker hull (noble deep navy-blue metal + gold trim)
  const main = draw25DVolumeBox(
    ctx,
    fx + fw * 0.07,
    fy + fh * 0.06,
    fw * 0.86,
    fh * 0.88,
    wallH,
    {
      roofTop: '#36568A',
      roofMid: '#243E6B',
      roofBot: '#182B4D',
      wallTop: '#1D3054',
      wallBot: '#0C1528',
      rim: '#F59E0B',
    },
    flash,
    {
      radius: 4,
      ribs: 4,
      gate: { widthRatio: 0.28, color: '#090F1A', glow: 'rgba(251, 191, 36, 0.72)' },
      windows: { count: 4, color: 'rgba(253, 224, 71, 0.72)' },
    }
  );

  // Noble gold-amber armor trim stripes along north & south main roof edges
  ctx.fillStyle = 'rgba(245, 158, 11, 0.82)';
  ctx.fillRect(main.rx + main.rw * 0.24, main.ry + 2.2, main.rw * 0.52, Math.max(2, u * 0.04));
  ctx.fillRect(main.rx + main.rw * 0.24, main.ry + main.rh - Math.max(4, u * 0.065), main.rw * 0.52, Math.max(2, u * 0.036));

  // 4 Armored Corner Navy-Steel Bastions with golden cap accents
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
    const bBox = draw25DVolumeBox(
      ctx,
      bx,
      by,
      bW,
      bH,
      u * 0.11,
      {
        roofTop: '#45679E',
        roofMid: '#314D7D',
        roofBot: '#1F3459',
        wallTop: '#1A2B4C',
        wallBot: '#0B1324',
        rim: tier === 3 ? '#FDE047' : '#FBBF24',
      },
      flash,
      { radius: 2.5, ribs: 1, castShadow: true }
    );
    ctx.fillStyle = tier >= 3 ? '#FDE047' : tier >= 2 ? 'rgba(251, 191, 36, 0.92)' : 'rgba(251, 191, 36, 0.72)';
    ctx.fillRect(bBox.rx + bBox.rw * 0.22, bBox.ry + bBox.rh * 0.36, bBox.rw * 0.56, Math.max(1.8, u * 0.035));
    // Tier 2 (Lv.5+): armored bastion turret nub; Tier 3 (Lv.10+): glowing energy beacon
    if (tier >= 2) {
      ctx.fillStyle = tier >= 3 ? '#FEF08A' : '#38BDF8';
      ctx.beginPath();
      ctx.arc(bBox.rx + bBox.rw * 0.5, bBox.ry + bBox.rh * 0.52, Math.max(1.8, u * 0.038), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Crisp golden tactical Helipad "H" on West deck
  const padX = main.rx + main.rw * 0.22;
  const padY = main.ry + main.rh * 0.52;
  const padR = u * 0.14;
  ctx.fillStyle = '#111E36';
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(padX, padY, padR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = Math.max(1.3, u * 0.032);
  ctx.beginPath();
  ctx.moveTo(padX - padR * 0.4, padY - padR * 0.42);
  ctx.lineTo(padX - padR * 0.4, padY + padR * 0.42);
  ctx.moveTo(padX + padR * 0.4, padY - padR * 0.42);
  ctx.lineTo(padX + padR * 0.4, padY + padR * 0.42);
  ctx.moveTo(padX - padR * 0.4, padY);
  ctx.lineTo(padX + padR * 0.4, padY);
  ctx.stroke();

  // Warm soft golden-amber aura around central command dome
  const cx = main.rx + main.rw * 0.54;
  const cy = main.ry + main.rh * 0.48;
  const domeR = u * 0.22;
  const hqPulse = 0.78 + Math.sin(time * 2.2) * 0.14;
  drawRadialBloom(ctx, cx, cy, domeR * 2.15, 'rgba(251, 191, 36, 0.42)', 'rgba(245, 158, 11, 0.08)', hqPulse);

  // Elevated Upper Command Bridge Cupola (royal navy steel + golden rim + warm glowing dome)
  draw25DCylinder(
    ctx,
    cx,
    cy,
    domeR,
    domeR * 0.85,
    u * 0.13,
    {
      wallLeft: '#1A2D4F',
      wallMid: '#45679E',
      wallRight: '#0E192E',
      topLight: '#5C82BD',
      topDark: '#243C66',
      rim: '#FBBF24',
    },
    flash
  );

  const domeTopY = cy - u * 0.065;
  const skylightGrad = ctx.createRadialGradient(
    cx - domeR * 0.15,
    domeTopY - domeR * 0.15,
    domeR * 0.06,
    cx,
    domeTopY,
    domeR * 0.68
  );
  skylightGrad.addColorStop(0, '#FEF08A');
  skylightGrad.addColorStop(0.55, '#F59E0B');
  skylightGrad.addColorStop(1, '#78350F');
  ctx.fillStyle = skylightGrad;
  ctx.strokeStyle = '#FDE68A';
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.ellipse(cx, domeTopY, domeR * 0.64, domeR * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Crisp gold-steel cross-struts over bridge skylight
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.65)';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(cx - domeR * 0.56, domeTopY);
  ctx.lineTo(cx + domeR * 0.56, domeTopY);
  ctx.moveTo(cx, domeTopY - domeR * 0.46);
  ctx.lineTo(cx, domeTopY + domeR * 0.46);
  ctx.stroke();

  // Tier 2 (Lv.5+): golden orbital containment ring around command dome; Lv.15 Omega: rotating twin arc
  if (tier >= 2) {
    ctx.save();
    ctx.translate(cx, domeTopY);
    ctx.rotate(time * (level >= 15 ? 1.1 : 0.5));
    ctx.strokeStyle = level >= 15 ? '#FDE047' : tier >= 3 ? '#FBBF24' : 'rgba(56, 189, 248, 0.75)';
    ctx.lineWidth = Math.max(1.2, u * 0.028);
    ctx.beginPath();
    ctx.arc(0, 0, domeR * 0.92, 0, Math.PI * 0.75);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, domeR * 0.92, Math.PI, Math.PI * 1.75);
    ctx.stroke();
    ctx.restore();
  }

  // Rotating Titanium-Gold Radar Dish on East upper deck (+ twin antenna on Tier 3)
  const radX = main.rx + main.rw * 0.82;
  const radY = main.ry + main.rh * 0.28;
  ctx.save();
  ctx.translate(radX, radY);
  ctx.rotate(time * 1.1);
  ctx.fillStyle = '#CBD5E1';
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.arc(-u * 0.02, 0, u * 0.095, -Math.PI * 0.6, Math.PI * 0.6, true);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  if (tier >= 3) {
    // Secondary South-East telemetry spire
    const spX = main.rx + main.rw * 0.82;
    const spY = main.ry + main.rh * 0.74;
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(spX, spY + u * 0.05);
    ctx.lineTo(spX, spY - u * 0.11);
    ctx.stroke();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(spX, spY - u * 0.12, Math.max(1.8, u * 0.032), 0, Math.PI * 2);
    ctx.fill();
  }

  // Spec A: Built-in roof pulse turret on Command Center!
  if (specId === 'a') {
    const tx = main.rx + main.rw * 0.54;
    const ty = main.ry + main.rh * 0.82;
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(Math.sin(time * 1.4) * 0.55 - Math.PI / 2);
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.arc(0, 0, u * 0.095, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(0, -u * 0.045, u * 0.16, u * 0.03);
    ctx.fillRect(0, u * 0.015, u * 0.16, u * 0.03);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(u * 0.13, -u * 0.048, u * 0.04, u * 0.036);
    ctx.fillRect(u * 0.13, u * 0.012, u * 0.04, u * 0.036);
    ctx.restore();
  }
}

export function drawAlloyFactory25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  time: number,
  flash: boolean,
  tier: 1 | 2 | 3 = 1
) {
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, '#F97316', flash);

  // Open side yard with conveyor belt & stacked steel I-beams (Right 32%)
  const yardX = fx + fw * 0.65;
  const yardW = fw * 0.29;
  ctx.fillStyle = '#11192B';
  ctx.fillRect(yardX, fy + fh * 0.14, yardW, fh * 0.72);

  // Animated conveyor belt slats
  const beltOff = (time * 10) % 6;
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.0;
  for (let sy = fy + fh * 0.16 + beltOff; sy < fy + fh * 0.56; sy += 6) {
    ctx.beginPath();
    ctx.moveTo(yardX + 2, sy);
    ctx.lineTo(yardX + yardW - 2, sy);
    ctx.stroke();
  }
  // Glowing hot alloy ingots moving on belt
  const ingotY = fy + fh * 0.18 + ((time * 10) % (fh * 0.34));
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(yardX + yardW * 0.2, ingotY, yardW * 0.6, Math.max(2.6, u * 0.07));
  ctx.fillStyle = '#FDE68A';
  ctx.fillRect(yardX + yardW * 0.28, ingotY + 0.6, yardW * 0.44, Math.max(1.0, u * 0.024));

  // Stacked steel I-beams in lower yard
  for (let i = 0; i < 3; i++) {
    const by = fy + fh * 0.64 + i * Math.max(2.6, u * 0.068);
    ctx.fillStyle = i === 0 ? '#CBD5E1' : '#94A3B8';
    ctx.fillRect(yardX + 1.5, by, yardW - 3, Math.max(2, u * 0.048));
    ctx.fillStyle = '#475569';
    ctx.fillRect(yardX + 1.5, by + Math.max(1.2, u * 0.03), yardW - 3, 1);
  }

  // Main Industrial Foundry Hall (Left 62%) with warm industrial-orange/amber roof armor & vivid furnace glow
  const hall = draw25DVolumeBox(
    ctx,
    fx + fw * 0.06,
    fy + fh * 0.12,
    fw * 0.58,
    fh * 0.76,
    u * 0.2,
    {
      roofTop: '#785844',
      roofMid: '#594032',
      roofBot: '#3A2921',
      wallTop: '#2E2627',
      wallBot: '#141114',
      rim: '#F59E0B',
    },
    flash,
    {
      radius: 2.5,
      ribs: 3,
      gate: { widthRatio: 0.48, color: '#1F0D06', glow: 'rgba(249, 115, 22, 0.92)' },
      castShadow: true,
    }
  );

  // Industrial-orange painted roof armor panel & safety stripe
  ctx.fillStyle = 'rgba(234, 88, 12, 0.52)';
  ctx.fillRect(hall.rx + hall.rw * 0.52, hall.ry + 2.5, hall.rw * 0.44, hall.rh - 5);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(hall.rx + hall.rw * 0.5, hall.ry + 1.5, Math.max(2.2, u * 0.05), hall.rh - 3);

  // Warm molten furnace skylight slits glowing on right roof slope
  const furnacePulse = 0.72 + Math.sin(time * 4.2) * 0.18;
  ctx.fillStyle = `rgba(251, 146, 60, ${furnacePulse.toFixed(2)})`;
  for (let i = 0; i < 3; i++) {
    const sy = hall.ry + hall.rh * (0.2 + i * 0.26);
    ctx.fillRect(hall.rx + hall.rw * 0.62, sy, hall.rw * 0.26, Math.max(2.4, hall.rh * 0.11));
  }
  drawRadialBloom(
    ctx,
    hall.rx + hall.rw * 0.72,
    hall.ry + hall.rh * 0.52,
    hall.rw * 0.58,
    'rgba(251, 146, 60, 0.45)',
    'rgba(234, 88, 12, 0.08)',
    furnacePulse
  );
  // Warm furnace spill at south blast gate
  drawRadialBloom(
    ctx,
    hall.rx + hall.rw * 0.5,
    hall.wallY + u * 0.14,
    hall.rw * 0.45,
    'rgba(251, 146, 60, 0.55)',
    'rgba(234, 88, 12, 0.08)',
    furnacePulse
  );

  // 2 (or 3 on Tier 2+) Heavy Steel Smokestacks with amber/gold hazard collars & soft smoke
  const stackR = u * 0.082;
  const stackPositions =
    tier >= 2
      ? [
          [hall.rx + hall.rw * 0.24, hall.ry + hall.rh * 0.2],
          [hall.rx + hall.rw * 0.24, hall.ry + hall.rh * 0.5],
          [hall.rx + hall.rw * 0.24, hall.ry + hall.rh * 0.8],
        ]
      : [
          [hall.rx + hall.rw * 0.26, hall.ry + hall.rh * 0.28],
          [hall.rx + hall.rw * 0.26, hall.ry + hall.rh * 0.68],
        ];

  for (let i = 0; i < stackPositions.length; i++) {
    const [sx, sy] = stackPositions[i];
    const c = draw25DCylinder(
      ctx,
      sx,
      sy,
      stackR,
      stackR * 0.75,
      u * (tier >= 3 ? 0.21 : 0.18),
      {
        wallLeft: '#3A3434',
        wallMid: '#8C7A6B',
        wallRight: '#1F1B1D',
        topLight: '#6B5D54',
        topDark: '#1C1917',
        rim: tier >= 2 ? '#FDE047' : '#F59E0B',
      },
      flash
    );
    ctx.fillStyle = '#1A0B05';
    ctx.beginPath();
    ctx.ellipse(sx, c.topY, stackR * 0.58, stackR * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    drawSmokePuffs(ctx, sx, c.topY - 1, u, time, i * 0.37);
  }

  // Tier 3 (Lv.10+): Second molten ingot conveyor line & golden trim on roof
  if (tier >= 3) {
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 1.25;
    ctx.strokeRect(hall.rx + 1.5, hall.ry + 1.5, hall.rw - 3, hall.rh - 3);
    const ingotShift = ((time * 14) % (fh * 0.54));
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(fx + fw * 0.74, fy + fh * 0.18 + ingotShift, fw * 0.14, Math.max(2.5, fh * 0.09));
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
  flash: boolean,
  tier: 1 | 2 | 3 = 1
) {
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, '#C084FC', flash);

  // Violet-indigo armored plasma containment platform
  const base = draw25DVolumeBox(
    ctx,
    fx + fw * 0.07,
    fy + fh * 0.16,
    fw * 0.86,
    fh * 0.74,
    u * 0.18,
    {
      roofTop: '#5B4587',
      roofMid: '#402F66',
      roofBot: '#291E45',
      wallTop: '#2B2145',
      wallBot: '#120D22',
      rim: '#C084FC',
    },
    flash,
    {
      radius: 3.5,
      ribs: 3,
      gate: { widthRatio: 0.28, color: '#140B24', glow: 'rgba(232, 121, 249, 0.75)' },
      castShadow: true,
    }
  );

  // Luminous violet-magenta energy conduit pipes + animated flow particles
  ctx.strokeStyle = '#E879F9';
  ctx.lineWidth = Math.max(2.0, u * 0.06);
  ctx.beginPath();
  ctx.moveTo(base.rx + base.rw * 0.2, base.ry + base.rh * 0.34);
  ctx.lineTo(base.rx + base.rw * 0.8, base.ry + base.rh * 0.34);
  ctx.moveTo(base.rx + base.rw * 0.2, base.ry + base.rh * 0.66);
  ctx.lineTo(base.rx + base.rw * 0.8, base.ry + base.rh * 0.66);
  ctx.stroke();

  // Flowing plasma pulses along conduits
  ctx.fillStyle = '#FDF4FF';
  for (let p = 0; p < 3; p++) {
    const frac = (time * 0.8 + p / 3) % 1;
    const px1 = base.rx + base.rw * (0.2 + frac * 0.6);
    const px2 = base.rx + base.rw * (0.8 - frac * 0.6);
    ctx.beginPath();
    ctx.arc(px1, base.ry + base.rh * 0.34, Math.max(1.3, u * 0.032), 0, Math.PI * 2);
    ctx.arc(px2, base.ry + base.rh * 0.66, Math.max(1.3, u * 0.032), 0, Math.PI * 2);
    ctx.fill();
  }

  // Tier 2/3 visual upgrade: reinforced containment ring & golden accents
  if (tier >= 2) {
    ctx.strokeStyle = tier >= 3 ? '#FDE047' : '#F0ABFC';
    ctx.lineWidth = Math.max(1.2, u * 0.03);
    ctx.beginPath();
    ctx.arc(base.rx + base.rw * 0.5, base.ry + base.rh * 0.5, u * (tier >= 3 ? 0.25 : 0.22), 0, Math.PI * 2);
    ctx.stroke();
  }

  const pulse = 0.74 + Math.sin(time * 3.2) * 0.18;

  // Left & Right Violet-Magenta Glowing Plasma Flasks
  const condR = u * 0.118;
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
        wallLeft: '#4C1D95',
        wallMid: '#C084FC',
        wallRight: '#3B0764',
        topLight: '#F0ABFC',
        topDark: '#7E22CE',
        rim: '#F5D0FE',
      },
      flash
    );
    // Glowing containment coil rings
    ctx.strokeStyle = 'rgba(245, 208, 254, 0.65)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(cx, c.topY + u * 0.1, condR * 0.96, condR * 0.52, 0, 0, Math.PI);
    ctx.stroke();
  }

  // Central High-Energy Plasma Containment Core with bright magenta-violet bloom
  const midX = base.rx + base.rw * 0.5;
  const midR = u * 0.15;
  drawRadialBloom(ctx, midX, cy, midR * 2.2, 'rgba(232, 121, 249, 0.52)', 'rgba(168, 85, 247, 0.08)', pulse);

  const midCyl = draw25DCylinder(
    ctx,
    midX,
    cy,
    midR,
    midR * 0.78,
    u * 0.3,
    {
      wallLeft: '#3B1E66',
      wallMid: '#9333EA',
      wallRight: '#240E42',
      topLight: '#E879F9',
      topDark: '#6B21A8',
      rim: '#F5D0FE',
    },
    flash
  );

  // Glowing vertical magenta-white plasma core window
  ctx.fillStyle = `rgba(250, 232, 255, ${pulse.toFixed(2)})`;
  ctx.fillRect(midX - Math.max(2.2, midR * 0.24), midCyl.topY + u * 0.05, Math.max(4.4, midR * 0.48), u * 0.17);
}

export function drawNanoIncubator25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  time: number,
  flash: boolean,
  tier: 1 | 2 | 3 = 1
) {
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, '#34D399', flash);

  // Lush Emerald Biotech Production Module (emerald-tinted alloy hull + glowing bio-airlock)
  const base = draw25DVolumeBox(
    ctx,
    fx + fw * 0.07,
    fy + fh * 0.14,
    fw * 0.86,
    fh * 0.76,
    u * 0.18,
    {
      roofTop: '#336E5E',
      roofMid: '#224F44',
      roofBot: '#15362F',
      wallTop: '#1B3D36',
      wallBot: '#0B1C19',
      rim: '#34D399',
    },
    flash,
    {
      radius: 4,
      ribs: 3,
      gate: { widthRatio: 0.32, color: '#071A15', glow: 'rgba(52, 211, 153, 0.82)' },
      castShadow: true,
    }
  );

  // Two lush glowing emerald bio-domes under crisp titanium arch ribs
  const pulse = 0.76 + Math.sin(time * 2.8) * 0.16;
  const chamberW = base.rw * 0.35;
  const chamberH = base.rh * 0.66;
  const cy = base.ry + base.rh * 0.17;

  for (const fracX of [0.11, 0.54]) {
    const cx0 = base.rx + base.rw * fracX;
    // Recessed chamber bezel
    ctx.fillStyle = '#082019';
    ctx.strokeStyle = '#6EE7B7';
    ctx.lineWidth = 1.05;
    roundRectPath(ctx, cx0, cy, chamberW, chamberH, 5);
    ctx.fill();
    ctx.stroke();

    // Rich emerald-green glowing nanite bio-chamber
    const bioGrad = ctx.createLinearGradient(cx0, cy, cx0 + chamberW, cy + chamberH);
    bioGrad.addColorStop(0, `rgba(110, 231, 183, ${pulse.toFixed(2)})`);
    bioGrad.addColorStop(0.5, `rgba(16, 185, 129, ${(pulse * 0.92).toFixed(2)})`);
    bioGrad.addColorStop(1, 'rgba(6, 95, 70, 0.92)');
    ctx.fillStyle = bioGrad;
    roundRectPath(ctx, cx0 + 2, cy + 2.5, chamberW - 4, chamberH - 5, 4);
    ctx.fill();

    // Soft emerald light halo over each dome
    drawRadialBloom(
      ctx,
      cx0 + chamberW / 2,
      cy + chamberH / 2,
      chamberW * 0.85,
      'rgba(52, 211, 153, 0.35)',
      'rgba(16, 185, 129, 0.04)',
      pulse
    );

    // Protective titanium reinforcement bands across bio-dome
    ctx.fillStyle = tier >= 3 ? '#FBBF24' : '#1E3A34';
    ctx.fillRect(cx0 + 1, cy + chamberH * 0.32, chamberW - 2, 2.2);
    ctx.fillRect(cx0 + 1, cy + chamberH * 0.66, chamberW - 2, 2.2);

    // Animated floating nanite particles inside chamber
    ctx.fillStyle = '#ECFDF5';
    for (let k = 0; k < 3; k++) {
      const nx = cx0 + chamberW * (0.25 + k * 0.25) + Math.sin(time * 2.5 + k * 2 + fracX * 5) * 1.6;
      const ny = cy + chamberH * (0.2 + ((time * 0.4 + k * 0.33 + fracX) % 0.65));
      ctx.beginPath();
      ctx.arc(nx, ny, Math.max(1.1, u * 0.025), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Crisp emerald repair cross emblem between bio-domes (instant repair/nanite readability)
  const midX = base.rx + base.rw * 0.5;
  const midY = base.ry + base.rh * 0.5;
  const crossR = Math.max(3.2, u * 0.075);
  ctx.fillStyle = '#062019';
  ctx.strokeStyle = tier >= 2 ? '#FDE047' : '#6EE7B7';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(midX, midY, crossR * 1.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#6EE7B7';
  ctx.fillRect(midX - crossR * 0.68, midY - crossR * 0.22, crossR * 1.36, crossR * 0.44);
  ctx.fillRect(midX - crossR * 0.22, midY - crossR * 0.68, crossR * 0.44, crossR * 1.36);
}

export function drawEnergyReactor25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  time: number,
  flash: boolean,
  tier: 1 | 2 | 3 = 1
) {
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, '#2DD4BF', flash);

  // Heavy Teal-Steel Turbine Substation Hall with turquoise energy contours
  const hall = draw25DVolumeBox(
    ctx,
    fx + fw * 0.08,
    fy + fh * 0.14,
    fw * 0.84,
    fh * 0.74,
    u * 0.19,
    {
      roofTop: '#316578',
      roofMid: '#214A5A',
      roofBot: '#15323F',
      wallTop: '#1A3B4A',
      wallBot: '#0B1A24',
      rim: '#2DD4BF',
    },
    flash,
    {
      radius: 3,
      ribs: 4,
      windows: { count: 3, color: 'rgba(94, 234, 212, 0.78)' },
      castShadow: true,
    }
  );

  // Cooling radiator fins along left & right flanks with turquoise energy conduits
  const finW = hall.rw * 0.17;
  const finH = hall.rh * 0.74;
  const finY = hall.ry + hall.rh * 0.13;
  for (const fx0 of [hall.rx + hall.rw * 0.05, hall.rx + hall.rw * 0.78]) {
    ctx.fillStyle = '#0F2533';
    ctx.strokeStyle = '#2DD4BF';
    ctx.lineWidth = 1.0;
    ctx.fillRect(fx0, finY, finW, finH);
    ctx.strokeRect(fx0, finY, finW, finH);
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.65)';
    for (let i = 1; i <= 4; i++) {
      const ly = finY + (finH * i) / 5;
      ctx.beginPath();
      ctx.moveTo(fx0 + 1, ly);
      ctx.lineTo(fx0 + finW - 1, ly);
      ctx.stroke();
    }
  }

  // Central Shielded Turquoise Energy Reactor Core with luminous aura
  const cx = hall.rx + hall.rw * 0.5;
  const cy = hall.ry + hall.rh * 0.5;
  const rOut = Math.min(hall.rw, hall.rh) * 0.36;
  const pulse = 0.76 + Math.sin(time * 3.6) * 0.16;

  drawRadialBloom(ctx, cx, cy, rOut * 1.9, 'rgba(45, 212, 191, 0.5)', 'rgba(6, 182, 212, 0.08)', pulse);

  ctx.fillStyle = '#071B26';
  ctx.strokeStyle = '#5EEAD4';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, rOut, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const coreGrad = ctx.createRadialGradient(cx, cy, rOut * 0.08, cx, cy, rOut * 0.75);
  coreGrad.addColorStop(0, '#CCFBF1');
  coreGrad.addColorStop(0.55, '#2DD4BF');
  coreGrad.addColorStop(1, '#0F766E');
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, rOut * 0.7, 0, Math.PI * 2);
  ctx.fill();

  // Rotating steel turbine blades + Tier 2/3 energy ring over glowing turquoise core
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(time * (1.8 + tier * 0.6));
  ctx.strokeStyle = '#1E3A4A';
  ctx.lineWidth = Math.max(1.5, u * 0.042);
  const bladeCount = tier >= 3 ? 6 : 4;
  for (let b = 0; b < bladeCount; b++) {
    ctx.rotate((Math.PI * 2) / bladeCount);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(rOut * 0.85, 0);
    ctx.stroke();
  }
  ctx.restore();

  if (tier >= 2) {
    ctx.strokeStyle = tier >= 3 ? '#FDE047' : '#5EEAD4';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(cx, cy, rOut * 1.12, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function drawStorage25D(
  ctx: CanvasRenderingContext2D,
  defId: 'alloy_storage' | 'plasma_storage' | 'nanite_bunker',
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  time: number,
  fillRatio: number,
  flash: boolean,
  tier: 1 | 2 | 3 = 1
) {
  const ratio = Math.max(0.08, Math.min(1, fillRatio));
  const accent =
    defId === 'alloy_storage'
      ? '#F59E0B'
      : defId === 'plasma_storage'
        ? '#C084FC'
        : '#34D399';
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, accent, flash);

  if (defId === 'alloy_storage') {
    // Realistic Cargo Terminal Bay with warm industrial-amber roof & bright alloy ingot stacks
    const bay = draw25DVolumeBox(
      ctx,
      fx + fw * 0.07,
      fy + fh * 0.1,
      fw * 0.86,
      fh * 0.8,
      u * 0.17,
      {
        roofTop: '#6E5544',
        roofMid: '#523E32',
        roofBot: '#362821',
        wallTop: '#2B2426',
        wallBot: '#131015',
        rim: '#F59E0B',
      },
      flash,
      { radius: 2.5, ribs: 3, gate: { widthRatio: 0.36, color: '#140E0A', glow: 'rgba(245, 158, 11, 0.55)' } }
    );

    // Open cargo recess on roof revealing stacked bright amber-gold alloy bars
    const innerX = bay.rx + bay.rw * 0.1;
    const innerY = bay.ry + bay.rh * 0.12;
    const innerW = bay.rw * 0.8;
    const innerH = bay.rh * 0.76;
    ctx.fillStyle = '#0F1524';
    ctx.fillRect(innerX, innerY, innerW, innerH);

    const visibleCrates = Math.max(1, Math.round(ratio * 12));
    const cw = (innerW - 7) / 4;
    const ch = (innerH - 6) / 3;
    for (let i = 0; i < visibleCrates; i++) {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const cx0 = innerX + 2 + col * (cw + 1);
      const cy0 = innerY + 2 + row * (ch + 1);
      draw25DVolumeBox(
        ctx,
        cx0,
        cy0,
        cw - 0.8,
        ch - 0.8,
        Math.max(2.2, ch * (tier >= 2 ? 0.36 : 0.28)),
        {
          roofTop: tier >= 3 ? '#FDE047' : '#F59E0B',
          roofMid: '#D97706',
          roofBot: '#92400E',
          wallTop: '#78350F',
          wallBot: '#3B1806',
          rim: '#FDE68A',
        },
        flash,
        { radius: 1.5, ribs: 0 }
      );
    }
    return;
  }

  // Category-coded Pressurized Cistern Tanks / Armored Vault for Plasma / Nanite / Energy Storage
  const vaultColors =
    defId === 'plasma_storage'
      ? {
          roofTop: '#564180',
          roofMid: '#3C2D5E',
          roofBot: '#261C40',
          wallTop: '#292042',
          wallBot: '#120D22',
          rim: '#C084FC',
        }
      : defId === 'nanite_bunker'
        ? {
            roofTop: '#2F6557',
            roofMid: '#1F493F',
            roofBot: '#14322B',
            wallTop: '#1A3A33',
            wallBot: '#0B1A17',
            rim: '#34D399',
          }
        : {
            roofTop: '#2E6073',
            roofMid: '#1F4657',
            roofBot: '#142F3D',
            wallTop: '#193747',
            wallBot: '#0B1924',
            rim: '#2DD4BF',
          };

  const rack = draw25DVolumeBox(
    ctx,
    fx + fw * 0.08,
    fy + fh * 0.14,
    fw * 0.84,
    fh * 0.74,
    u * 0.15,
    vaultColors,
    flash,
    { radius: 3.5, ribs: 2, castShadow: true }
  );

  const count = defId === 'nanite_bunker' ? 3 : 2;
  // Unique silhouette for Nanite Bunker: hexagonal hermetically sealed stasis pods with pulsing emerald core
  if (defId === 'nanite_bunker') {
    const podCount = tier >= 3 ? 3 : 2;
    const podR = Math.min(rack.rw, rack.rh) * (podCount === 3 ? 0.24 : 0.29);
    const pulse = 0.72 + Math.sin(time * 3.4) * 0.22;
    const coords =
      podCount === 3
        ? [
            [rack.rx + rack.rw * 0.27, rack.ry + rack.rh * 0.36],
            [rack.rx + rack.rw * 0.73, rack.ry + rack.rh * 0.36],
            [rack.rx + rack.rw * 0.5, rack.ry + rack.rh * 0.72],
          ]
        : [
            [rack.rx + rack.rw * 0.31, rack.ry + rack.rh * 0.5],
            [rack.rx + rack.rw * 0.69, rack.ry + rack.rh * 0.5],
          ];
    for (const [px, py] of coords) {
      ctx.fillStyle = '#09201A';
      ctx.strokeStyle = tier >= 2 ? '#6EE7B7' : '#34D399';
      ctx.lineWidth = tier >= 3 ? 1.5 : 1.15;
      drawPolygon(ctx, px, py, podR, 6, Math.PI / 6);
      ctx.fill();
      ctx.stroke();

      drawRadialBloom(ctx, px, py, podR * 1.1, 'rgba(52, 211, 153, 0.55)', 'rgba(16, 185, 129, 0.05)', pulse * ratio);
      ctx.fillStyle = '#34D399';
      ctx.beginPath();
      ctx.arc(px, py, podR * (0.26 + ratio * 0.34), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ECFDF5';
      ctx.beginPath();
      ctx.arc(px, py, podR * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  // Plasma Storage: 2 (or 3 on Tier 3) animated pressurized violet-magenta cryo-tanks
  const plasmaCount = tier >= 3 ? 3 : 2;
  const tankW = (rack.rw * 0.8) / plasmaCount - 2;
  const tankH = rack.rh * 0.72;
  const liquidColor = 'rgba(232, 121, 249, 0.88)';
  const tankBorder = tier >= 3 ? '#FDE047' : '#C084FC';

  for (let i = 0; i < plasmaCount; i++) {
    const tx = rack.rx + rack.rw * 0.1 + i * (tankW + 2.5);
    const ty = rack.ry + rack.rh * 0.14;

    // Pressurized steel tank body
    ctx.fillStyle = '#121B2D';
    roundRectPath(ctx, tx, ty, tankW, tankH, 4);
    ctx.fill();
    ctx.strokeStyle = tankBorder;
    ctx.lineWidth = tier >= 2 ? 1.35 : 1.05;
    ctx.stroke();

    // Glowing vertical sight-glass fill gauge with animated plasma bubbles
    const gaugeW = Math.max(3.0, tankW * 0.36);
    const gaugeX = tx + (tankW - gaugeW) / 2;
    ctx.fillStyle = '#070D19';
    ctx.fillRect(gaugeX, ty + 3, gaugeW, tankH - 6);
    const wave = Math.sin(time * 3.5 + i * 1.7) * 1.2;
    const fillH = Math.max(2, (tankH - 8) * ratio + wave);
    ctx.fillStyle = liquidColor;
    ctx.fillRect(gaugeX + 0.5, ty + tankH - 3 - fillH, gaugeW - 1, fillH);
    // Rising bubble glint
    const bubY = ty + tankH - 4 - ((time * 12 + i * 7) % Math.max(4, fillH));
    ctx.fillStyle = '#FDF4FF';
    ctx.fillRect(gaugeX + gaugeW * 0.35, bubY, 1.5, 1.5);

    // Steel strapping bands (extra armor band on Tier 2+)
    ctx.fillStyle = tier >= 2 ? '#CBD5E1' : '#475569';
    ctx.fillRect(tx, ty + tankH * 0.3, tankW, 1.6);
    ctx.fillRect(tx, ty + tankH * 0.68, tankW, 1.6);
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
  flash: boolean,
  tier: 1 | 2 | 3 = 1,
  specId?: 'a' | 'b'
) {
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, '#F97316', flash);

  // Heavy Industrial-Orange Weapon Forge Hangar with glowing molten assembly pit
  const hall = draw25DVolumeBox(
    ctx,
    fx + fw * 0.06,
    fy + fh * 0.08,
    fw * 0.88,
    fh * 0.84,
    u * 0.2,
    {
      roofTop: '#6E5548',
      roofMid: '#513D35',
      roofBot: '#352724',
      wallTop: '#2B2326',
      wallBot: '#130F14',
      rim: '#F97316',
    },
    flash,
    {
      radius: 3.5,
      ribs: 4,
      gate: { widthRatio: 0.46, color: '#1F0E07', glow: 'rgba(249, 115, 22, 0.9)' },
      castShadow: true,
    }
  );

  // Recessed Forge Pit inside retracted roof doors with warm molten glow
  const pitX = hall.rx + hall.rw * 0.16;
  const pitY = hall.ry + hall.rh * 0.22;
  const pitW = hall.rw * 0.68;
  const pitH = hall.rh * 0.56;
  const cx = pitX + pitW / 2;
  const cy = pitY + pitH / 2;

  ctx.fillStyle = '#1D0E0A';
  roundRectPath(ctx, pitX, pitY, pitW, pitH, 2.5);
  ctx.fill();

  const forgePulse = 0.75 + Math.sin(time * 3.8) * 0.18;
  drawRadialBloom(ctx, cx, cy, pitW * 0.68, 'rgba(251, 146, 60, 0.62)', 'rgba(234, 88, 12, 0.1)', forgePulse);

  // Sliding industrial-orange armored roof panels
  ctx.fillStyle = '#C2591A';
  ctx.fillRect(hall.rx + hall.rw * 0.08, hall.ry + 2, hall.rw * 0.84, hall.rh * 0.15);
  ctx.fillRect(hall.rx + hall.rw * 0.08, hall.ry + hall.rh * 0.83, hall.rw * 0.84, hall.rh * 0.14);
  ctx.fillStyle = '#FDBA74';
  ctx.fillRect(hall.rx + hall.rw * 0.08, hall.ry + 2, hall.rw * 0.84, 1.2);

  // Crisp high-contrast weapon barrel silhouette on assembly jig inside pit
  ctx.fillStyle = '#E2E8F0';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1;
  ctx.fillRect(pitX + pitW * 0.12, cy - u * 0.035, pitW * 0.72, Math.max(2.6, u * 0.075));
  ctx.strokeRect(pitX + pitW * 0.12, cy - u * 0.035, pitW * 0.72, Math.max(2.6, u * 0.075));
  ctx.fillStyle = specId === 'b' ? '#38BDF8' : '#FACC15';
  ctx.fillRect(pitX + pitW * 0.62, cy - u * 0.02, pitW * 0.2, Math.max(1.6, u * 0.04));

  // Overhead titanium gantry crane beam (+ second beam on Tier 3)
  ctx.fillStyle = tier >= 3 ? '#FDE047' : '#94A3B8';
  ctx.fillRect(pitX - 2, cy - u * 0.1, pitW + 4, Math.max(2.2, u * 0.055));
  if (tier >= 3) {
    ctx.fillRect(pitX - 2, cy + u * 0.06, pitW + 4, Math.max(2.0, u * 0.05));
  }

  // Articulated welding crane trolley moving along beam
  const swing = Math.sin(time * 2.2) * pitW * 0.24;
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(cx + swing - 3, cy - u * 0.12, 6, Math.max(4, u * 0.11));

  // Bright molten welding spark
  if (Math.sin(time * 10) > 0.3) {
    drawRadialBloom(ctx, cx + swing, cy + u * 0.01, Math.max(5, u * 0.14), 'rgba(254, 240, 138, 0.9)', 'rgba(249, 115, 22, 0.15)', 0.9);
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(cx + swing, cy + u * 0.01, Math.max(1.6, u * 0.04), 0, Math.PI * 2);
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
  flash: boolean,
  tier: 1 | 2 | 3 = 1
) {
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, '#A78BFA', flash);

  // Violet-Lavender Science Complex matching config accent #A78BFA
  const lab = draw25DVolumeBox(
    ctx,
    fx + fw * 0.07,
    fy + fh * 0.1,
    fw * 0.86,
    fh * 0.82,
    u * 0.19,
    {
      roofTop: '#6B5C99',
      roofMid: '#4E4178',
      roofBot: '#322952',
      wallTop: '#2E264C',
      wallBot: '#141026',
      rim: tier >= 3 ? '#FDE047' : '#A78BFA',
    },
    flash,
    {
      radius: 4,
      ribs: 2,
      windows: { count: 4, color: 'rgba(196, 181, 253, 0.88)' },
      castShadow: true,
    }
  );

  // Luminous Lavender-Violet Geodesic Observatory Dome on roof
  const cx = lab.rx + lab.rw * 0.46;
  const cy = lab.ry + lab.rh * 0.5;
  const domeR = Math.min(lab.rw, lab.rh) * 0.37;
  const labPulse = 0.74 + Math.sin(time * 2.6) * 0.14;

  drawRadialBloom(ctx, cx, cy, domeR * 1.65, 'rgba(167, 139, 250, 0.44)', 'rgba(139, 92, 246, 0.08)', labPulse);

  const domeGrad = ctx.createRadialGradient(cx - domeR * 0.25, cy - domeR * 0.25, domeR * 0.08, cx, cy, domeR);
  domeGrad.addColorStop(0, '#EDE9FE');
  domeGrad.addColorStop(0.5, '#8B5CF6');
  domeGrad.addColorStop(1, '#3B0764');
  ctx.fillStyle = domeGrad;
  ctx.strokeStyle = '#DDD6FE';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, domeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rotating observatory ring around dome (faster on Tier 2/3)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(time * (0.9 + tier * 0.45));
  ctx.strokeStyle = tier >= 3 ? '#FDE047' : '#C4B5FD';
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.arc(0, 0, domeR * 1.16, 0, Math.PI * 0.65);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, domeR * 1.16, Math.PI, Math.PI * 1.65);
  ctx.stroke();
  ctx.restore();

  // Geodesic dome ribs & observatory slit
  ctx.strokeStyle = 'rgba(237, 233, 254, 0.45)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.ellipse(cx, cy, domeR * 0.48, domeR, 0, 0, Math.PI * 2);
  ctx.moveTo(cx - domeR, cy);
  ctx.lineTo(cx + domeR, cy);
  ctx.stroke();

  ctx.fillStyle = 'rgba(237, 233, 254, 0.85)';
  ctx.fillRect(cx - domeR * 0.1, cy - domeR * 0.72, domeR * 0.2, domeR * 0.52);

  // Twin blinking comm antennas on East wing (+3rd on Tier 2+)
  const ax = lab.rx + lab.rw * 0.84;
  const antYs = tier >= 2 ? [0.24, 0.5, 0.76] : [0.3, 0.7];
  for (let i = 0; i < antYs.length; i++) {
    const ay = lab.ry + lab.rh * antYs[i];
    ctx.strokeStyle = '#DDD6FE';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(ax, ay - lab.rh * 0.16);
    ctx.stroke();
    ctx.fillStyle = Math.sin(time * 5 + i * 2) > 0 ? '#E879F9' : '#A78BFA';
    ctx.beginPath();
    ctx.arc(ax, ay - lab.rh * 0.17, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawExpeditionHangar25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  time: number,
  flash: boolean,
  tier: 1 | 2 | 3 = 1,
  expeditionActive = false
) {
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, '#34D399', flash);

  // Flight Apron Tarmac with crisp amber hazard striping
  const deckX = fx + fw * 0.08;
  const deckY = fy + fh * 0.44;
  const deckW = fw * 0.84;
  const deckH = fh * 0.46;
  ctx.fillStyle = '#0F2024';
  roundRectPath(ctx, deckX, deckY, deckW, deckH, 2.5);
  ctx.fill();

  const stripeH = Math.max(2.4, fh * 0.075);
  const sy = deckY + deckH - stripeH;
  ctx.fillStyle = '#141B26';
  ctx.fillRect(deckX, sy, deckW, stripeH);
  ctx.fillStyle = 'rgba(245, 158, 11, 0.82)';
  const segW = deckW / 8;
  for (let i = 0; i < 8; i += 2) {
    ctx.fillRect(deckX + i * segW, sy, segW, stripeH);
  }

  // North Curved-Vault Emerald-Steel Hangar Building matching config accent #34D399
  const hang = draw25DVolumeBox(
    ctx,
    fx + fw * 0.08,
    fy + fh * 0.06,
    fw * 0.84,
    fh * 0.46,
    u * 0.16,
    {
      roofTop: '#3E7369',
      roofMid: '#2B544E',
      roofBot: '#1B3835',
      wallTop: '#1A3634',
      wallBot: '#0B1A1B',
      rim: tier >= 3 ? '#FDE047' : '#34D399',
    },
    flash,
    {
      radius: 3,
      ribs: 3,
      gate: { widthRatio: 0.58, color: '#071413', glow: 'rgba(52, 211, 153, 0.72)' },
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

  const cx = fx + fw * 0.5;
  const dy = deckY + deckH * 0.44 + Math.sin(time * 2.2) * 0.5;
  if (expeditionActive) {
    // Drone away on expedition: pulsing emerald runway beacon & dashed landing circle
    const bp = 0.45 + Math.sin(time * 6) * 0.4;
    ctx.save();
    ctx.strokeStyle = `rgba(52, 211, 153, ${bp.toFixed(2)})`;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 2]);
    ctx.beginPath();
    ctx.arc(cx, deckY + deckH * 0.44, u * 0.16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#6EE7B7';
    ctx.beginPath();
    ctx.arc(cx, deckY + deckH * 0.44, u * 0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    // Parked Sleek Titanium Recon Drone on Apron (+ mini flanker drone on Tier 2/3)
    const drawMiniDrone = (dx: number, dyy: number, sc: number) => {
      ctx.fillStyle = 'rgba(2, 6, 23, 0.6)';
      ctx.beginPath();
      ctx.ellipse(dx + 1.5, dyy + u * 0.07 * sc, u * 0.16 * sc, u * 0.08 * sc, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = flash ? '#FFFFFF' : '#CBD5E1';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(dx, dyy - u * 0.16 * sc);
      ctx.lineTo(dx + u * 0.19 * sc, dyy + u * 0.07 * sc);
      ctx.lineTo(dx + u * 0.05 * sc, dyy + u * 0.04 * sc);
      ctx.lineTo(dx, dyy + u * 0.12 * sc);
      ctx.lineTo(dx - u * 0.05 * sc, dyy + u * 0.04 * sc);
      ctx.lineTo(dx - u * 0.19 * sc, dyy + u * 0.07 * sc);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#34D399';
      ctx.beginPath();
      ctx.ellipse(dx, dyy - u * 0.04 * sc, u * 0.032 * sc, u * 0.052 * sc, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    drawMiniDrone(cx, dy, 1);
    if (tier >= 2) drawMiniDrone(cx - fw * 0.24, dy + 1, 0.56);
    if (tier >= 3) drawMiniDrone(cx + fw * 0.24, dy + 1, 0.56);
  }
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
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, '#F59E0B', flash);

  // Compact Industrial Munitions Workshop with warm amber-steel roof & supply crates
  const box = draw25DVolumeBox(
    ctx,
    fx + fw * 0.08,
    fy + fh * 0.1,
    fw * 0.84,
    fh * 0.78,
    u * 0.17,
    {
      roofTop: '#645448',
      roofMid: '#4A3D36',
      roofBot: '#312825',
      wallTop: '#262328',
      wallBot: '#121017',
      rim: '#F59E0B',
    },
    flash,
    {
      radius: 3,
      ribs: 3,
      gate: { widthRatio: 0.38, color: '#140E09', glow: 'rgba(245, 158, 11, 0.7)' },
      castShadow: true,
    }
  );

  // Roof vent & stacked military supply crates on loading deck
  ctx.fillStyle = '#182231';
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 0.9;
  ctx.fillRect(box.rx + box.rw * 0.12, box.ry + box.rh * 0.18, box.rw * 0.34, box.rh * 0.62);
  ctx.strokeRect(box.rx + box.rw * 0.12, box.ry + box.rh * 0.18, box.rw * 0.34, box.rh * 0.62);

  // Bright amber crate accents
  ctx.fillStyle = '#64748B';
  ctx.fillRect(box.rx + box.rw * 0.56, box.ry + box.rh * 0.22, box.rw * 0.28, box.rh * 0.24);
  ctx.fillRect(box.rx + box.rw * 0.56, box.ry + box.rh * 0.54, box.rw * 0.28, box.rh * 0.24);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(box.rx + box.rw * 0.56, box.ry + box.rh * 0.22, box.rw * 0.28, 2.5);
  ctx.fillRect(box.rx + box.rw * 0.56, box.ry + box.rh * 0.54, box.rw * 0.28, 2.5);
  void time;
}

export function drawEnergyWall25D(
  ctx: CanvasRenderingContext2D,
  _defId: 'energy_wall',
  x: number,
  y: number,
  w: number,
  h: number,
  level: number,
  time: number,
  neighbors: BaseStructureRenderOptions['wallNeighbors'],
  flash: boolean
) {
  const wallTier = level >= 15 ? 4 : level >= 10 ? 3 : level >= 5 ? 2 : 1;
  const pulse = 0.78 + Math.sin(time * 3.0) * 0.16;

  const u = Math.min(w, h);
  const cx = x + w / 2;
  const cy = y + h / 2;
  const wallThick = Math.max(7, u * (wallTier >= 3 ? 0.5 : 0.46));
  const frontH = Math.max(3.5, u * (wallTier >= 3 ? 0.24 : 0.2));
  const topY = cy - wallThick * 0.5;
  const bleed = 0.65; // seamless overlap across cell edges

  const up = Boolean(neighbors?.up);
  const down = Boolean(neighbors?.down);
  const left = Boolean(neighbors?.left);
  const right = Boolean(neighbors?.right);
  const isStraightRun = (left && right && !up && !down) || (up && down && !left && !right);

  const bodyTop = flash ? '#F8FAFC' : wallTier >= 3 ? '#283245' : '#2C364A';
  const bodyHighlight = flash ? '#FFFFFF' : '#43526D';
  const bodyFront = flash ? '#CBD5E1' : '#1B2333';
  const outlineColor = '#101622';
  const goldMain = '#D9A441';
  const goldHi = '#F7D77E';
  const goldDark = '#8A5E18';
  const energyMain = wallTier === 4 ? '#5EEAD4' : wallTier >= 2 ? '#38F2FF' : '#4CE8FF';
  const energyCore = '#E0FCFF';

  ctx.save();

  // 1. Contact ground shadow (0 ctx.shadowBlur)
  ctx.fillStyle = 'rgba(2, 6, 23, 0.5)';
  if (left || right) {
    const sx = left ? x - bleed : cx - wallThick * 0.5;
    const sw = (left ? w / 2 + bleed : wallThick * 0.5) + (right ? w / 2 + bleed : wallThick * 0.5);
    ctx.fillRect(sx + 1.5, topY + wallThick * 0.62 + frontH + 1, sw, Math.max(2.5, u * 0.14));
  }
  if (up || down || (!left && !right)) {
    const sy = up ? y - bleed : topY;
    const sh =
      (up ? cy - y + bleed : 0) +
      (down ? y + h - cy + bleed : wallThick * 0.62 + frontH + 1.5);
    ctx.fillRect(cx - wallThick * 0.5 + 2, sy + 2.5, wallThick, sh);
  }

  // 2. Monolithic Horizontal Span
  if (left || right) {
    const sx = left ? x - bleed : cx - wallThick * 0.5;
    const sw = (left ? w / 2 + bleed : wallThick * 0.5) + (right ? w / 2 + bleed : wallThick * 0.5);
    const deckH = wallThick * 0.64;

    // Front dark 2.5D face
    ctx.fillStyle = bodyFront;
    ctx.fillRect(sx, topY + deckH, sw, frontH);

    // Top armored deck
    ctx.fillStyle = bodyTop;
    ctx.fillRect(sx, topY, sw, deckH);

    // Top edge specular highlight
    ctx.fillStyle = bodyHighlight;
    ctx.fillRect(sx, topY + 0.8, sw, 1.1);

    // Outer dark contour lines (only top & bottom outer edges so horizontal joints are invisible)
    ctx.fillStyle = outlineColor;
    ctx.fillRect(sx, topY - 0.7, sw, 1.1);
    ctx.fillRect(sx, topY + deckH + frontH - 0.4, sw, 1.1);

    // Gold armor bands / ribs by tier
    if (wallTier >= 2) {
      ctx.fillStyle = goldMain;
      const bandH = wallTier >= 4 ? 1.8 : 1.3;
      ctx.fillRect(sx, topY + deckH - bandH * 0.5, sw, bandH);
      // Periodic gold ribs along straight wall
      ctx.fillStyle = goldDark;
      ctx.fillRect(cx - 1.3, topY + deckH, 2.6, frontH * 0.85);
      ctx.fillStyle = goldMain;
      ctx.fillRect(cx - 1.0, topY + 0.6, 2.0, deckH - 0.6);
    }

    // Tier 3 & 4 spikes along outer front face
    if (wallTier >= 3 && !down) {
      const spikeColor = wallTier === 4 ? goldHi : '#7DD3FC';
      const spikeBase = wallTier === 4 ? goldDark : '#334155';
      const spikeY = topY + deckH + frontH * 0.55;
      for (const offset of [-w * 0.26, w * 0.26]) {
        const spx = cx + offset;
        ctx.fillStyle = spikeBase;
        ctx.beginPath();
        ctx.moveTo(spx - 1.8, spikeY);
        ctx.lineTo(spx + 1.8, spikeY);
        ctx.lineTo(spx, spikeY + Math.max(3.2, u * 0.16));
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = spikeColor;
        ctx.beginPath();
        ctx.moveTo(spx - 1.0, spikeY + 0.5);
        ctx.lineTo(spx + 1.0, spikeY + 0.5);
        ctx.lineTo(spx, spikeY + Math.max(3.0, u * 0.15));
        ctx.closePath();
        ctx.fill();
      }
    }

    // Energy conduit along top center
    ctx.globalAlpha = pulse;
    if (wallTier === 1) {
      ctx.fillStyle = energyMain;
      ctx.fillRect(sx, topY + deckH * 0.36, sw, Math.max(1.5, deckH * 0.24));
    } else if (wallTier === 2) {
      ctx.fillStyle = energyMain;
      ctx.fillRect(sx, topY + deckH * 0.24, sw, Math.max(2.4, deckH * 0.44));
      ctx.fillStyle = energyCore;
      ctx.fillRect(sx, topY + deckH * 0.38, sw, Math.max(1.0, deckH * 0.16));
    } else if (wallTier === 3) {
      // Dual parallel plasma beams
      const lineH = Math.max(1.3, deckH * 0.2);
      ctx.fillStyle = energyMain;
      ctx.fillRect(sx, topY + deckH * 0.18, sw, lineH);
      ctx.fillRect(sx, topY + deckH * 0.62, sw, lineH);
      ctx.fillStyle = energyCore;
      ctx.fillRect(sx, topY + deckH * 0.22, sw, lineH * 0.45);
      ctx.fillRect(sx, topY + deckH * 0.66, sw, lineH * 0.45);
    } else {
      // Tier 4 Omega: translucent golden-cyan energy crest shield
      const crestH = Math.max(4.5, u * 0.22);
      const crestGrad = ctx.createLinearGradient(0, topY - crestH, 0, topY + deckH * 0.5);
      crestGrad.addColorStop(0, 'rgba(250, 224, 130, 0.72)');
      crestGrad.addColorStop(0.55, 'rgba(94, 234, 212, 0.42)');
      crestGrad.addColorStop(1, 'rgba(56, 189, 248, 0.12)');
      ctx.fillStyle = crestGrad;
      ctx.fillRect(sx, topY - crestH + deckH * 0.35, sw, crestH);
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(sx, topY - crestH + deckH * 0.35, sw, 1.2);
      ctx.fillStyle = energyCore;
      ctx.fillRect(sx, topY + deckH * 0.34, sw, Math.max(1.6, deckH * 0.24));
    }
    ctx.globalAlpha = 1;
  }

  // 3. Monolithic Vertical Span
  if (up || down) {
    const sy = up ? y - bleed : topY;
    const sh =
      (up ? topY - y + bleed : 0) + (down ? y + h - topY + bleed : wallThick * 0.64 + frontH);
    const vW = wallThick * 0.86;
    const vx = cx - vW / 2;

    ctx.fillStyle = bodyTop;
    ctx.fillRect(vx, sy, vW, sh);

    // Side shadow bevel (right face)
    ctx.fillStyle = bodyFront;
    ctx.fillRect(vx + vW * 0.72, sy, vW * 0.28, sh);

    // Left edge highlight
    ctx.fillStyle = bodyHighlight;
    ctx.fillRect(vx + 0.7, sy, 1.1, sh);

    // Outer dark contour lines (left & right exposed edges)
    ctx.fillStyle = outlineColor;
    ctx.fillRect(vx - 0.7, sy, 1.1, sh);
    ctx.fillRect(vx + vW - 0.4, sy, 1.1, sh);

    if (wallTier >= 2) {
      ctx.fillStyle = goldMain;
      ctx.fillRect(vx + 0.6, cy - 1.1, vW - 1.2, 2.2);
    }

    // Tier 3 & 4 spikes along outer vertical sides
    if (wallTier >= 3) {
      const spikeColor = wallTier === 4 ? goldHi : '#7DD3FC';
      const spikeBase = wallTier === 4 ? goldDark : '#334155';
      const spLen = Math.max(3.0, u * 0.14);
      for (const side of [-1, 1]) {
        if ((side === -1 && left) || (side === 1 && right)) continue;
        const baseX = side === -1 ? vx : vx + vW;
        ctx.fillStyle = spikeBase;
        ctx.beginPath();
        ctx.moveTo(baseX, cy - 1.8);
        ctx.lineTo(baseX, cy + 1.8);
        ctx.lineTo(baseX + side * spLen, cy);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = spikeColor;
        ctx.beginPath();
        ctx.moveTo(baseX, cy - 0.9);
        ctx.lineTo(baseX, cy + 0.9);
        ctx.lineTo(baseX + side * (spLen - 0.3), cy);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Vertical energy conduit
    ctx.globalAlpha = pulse;
    if (wallTier === 1) {
      ctx.fillStyle = energyMain;
      ctx.fillRect(cx - Math.max(0.9, vW * 0.12), sy, Math.max(1.6, vW * 0.24), sh);
    } else if (wallTier === 2) {
      ctx.fillStyle = energyMain;
      ctx.fillRect(cx - vW * 0.18, sy, vW * 0.36, sh);
      ctx.fillStyle = energyCore;
      ctx.fillRect(cx - vW * 0.07, sy, vW * 0.14, sh);
    } else if (wallTier === 3) {
      const lineW = Math.max(1.2, vW * 0.16);
      ctx.fillStyle = energyMain;
      ctx.fillRect(cx - vW * 0.26, sy, lineW, sh);
      ctx.fillRect(cx + vW * 0.1, sy, lineW, sh);
    } else {
      ctx.fillStyle = 'rgba(250, 224, 130, 0.52)';
      ctx.fillRect(cx - vW * 0.22, sy, vW * 0.44, sh);
      ctx.fillStyle = energyCore;
      ctx.fillRect(cx - vW * 0.08, sy, vW * 0.16, sh);
    }
    ctx.globalAlpha = 1;
  }

  // 4. Bastion / Corner / Junction / End Pylon — ONLY on non-straight cells!
  if (!isStraightRun) {
    const postW = wallThick * (wallTier >= 4 ? 1.26 : wallTier >= 3 ? 1.18 : 1.1);
    const postH = wallThick * (wallTier >= 4 ? 1.22 : 1.1);
    const postDepth = Math.max(4, frontH * (wallTier >= 4 ? 1.2 : 1.0));
    const px0 = cx - postW / 2;
    const py0 = cy - postH * 0.56;

    draw25DVolumeBox(
      ctx,
      px0,
      py0,
      postW,
      postH,
      postDepth,
      {
        roofTop: '#3E4C66',
        roofMid: '#2C364A',
        roofBot: '#1E2738',
        wallTop: '#1B2333',
        wallBot: '#101622',
        rim: wallTier >= 2 ? goldMain : '#5B6E8C',
      },
      flash,
      { radius: 2.2, ribs: 0 }
    );

    // Gold corner/cap trim on pylon
    ctx.strokeStyle = wallTier >= 2 ? goldHi : goldMain;
    ctx.lineWidth = wallTier >= 3 ? 1.45 : 1.05;
    roundRectPath(ctx, px0 + 1, py0 + 1, postW - 2, postH * 0.72 - 1, 1.8);
    ctx.stroke();

    if (wallTier === 4) {
      // Tier 4 Omega: golden crown turrets + glowing turquoise-gold core
      const crownY = py0 - Math.max(2.5, u * 0.12);
      const coreR = Math.max(2.6, postW * 0.24);
      ctx.fillStyle = goldMain;
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = 0.8;
      // 3 crown prongs
      for (const ox of [-postW * 0.34, 0, postW * 0.34]) {
        const prH = ox === 0 ? 4.2 : 3.2;
        ctx.fillRect(cx + ox - 1.4, crownY + (4.2 - prH), 2.8, prH);
      }
      // Radiant turquoise-gold core
      ctx.fillStyle = '#5EEAD4';
      ctx.globalAlpha = pulse;
      ctx.beginPath();
      ctx.arc(cx, py0 + postH * 0.34, coreR * 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(cx, py0 + postH * 0.34, coreR * 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else {
      // Illuminated energy node on bastion cap
      ctx.fillStyle = energyMain;
      ctx.globalAlpha = pulse;
      ctx.beginPath();
      ctx.arc(cx, py0 + postH * 0.34, Math.max(1.8, postW * (wallTier >= 2 ? 0.2 : 0.15)), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = energyCore;
      ctx.beginPath();
      ctx.arc(cx, py0 + postH * 0.34, Math.max(0.9, postW * 0.08), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  ctx.restore();
}

export function drawTrap25D(
  ctx: CanvasRenderingContext2D,
  defId: 'emp_mine' | 'cryo_trap',
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  time: number,
  triggered: boolean,
  flash: boolean,
  tier: 1 | 2 | 3 | 4 = 1
) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const trapScale = tier === 4 ? 1.12 : tier === 3 ? 1.08 : tier === 2 ? 1.04 : 1.0;
  const r = Math.min(w, h) * 0.38 * trapScale;
  const isCryo = defId === 'cryo_trap';
  const accent = isCryo ? '#38BDF8' : '#FACC15';

  // Flat compact floor plate: scale (1.04x / 1.08x / 1.12x) + thicker outer rim by tier (no extra rings/towers)
  ctx.fillStyle = isCryo ? '#08182B' : '#181409';
  ctx.strokeStyle = tier >= 4 ? '#F0C65A' : tier >= 2 ? '#D9A441' : accent;
  ctx.lineWidth = tier === 4 ? 2.4 : tier === 3 ? 2.0 : tier === 2 ? 1.6 : 1.1;
  drawPolygon(ctx, cx, cy, r * 1.04, isCryo ? 6 : 8, isCryo ? 0 : Math.PI / 8);
  ctx.fill();
  ctx.stroke();

  if (triggered) {
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.45)';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.5, 0, Math.PI * 2);
    ctx.stroke();
    return;
  }

  const blink = 0.6 + Math.sin(time * (isCryo ? 4.2 : 7)) * 0.35;
  drawRadialBloom(ctx, cx, cy, r * 0.95, accent, 'rgba(0,0,0,0)', blink * 0.42);

  if (isCryo) {
    // 6-prong pulsing frost crystal / snowflake emblem
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(time * (0.4 + tier * 0.2));
    ctx.strokeStyle = '#BAE6FD';
    ctx.lineWidth = Math.max(1.3, u * 0.055);
    for (let k = 0; k < 3; k++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(-r * 0.62, 0);
      ctx.lineTo(r * 0.62, 0);
      ctx.stroke();
    }
    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    // EMP Mine: dashed hazard ring + crisp lightning bolt emblem
    ctx.save();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
    ctx.lineWidth = 1.1;
    ctx.setLineDash([2.5, 2]);
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = flash ? '#FFFFFF' : '#FDE047';
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.08, cy - r * 0.52);
    ctx.lineTo(cx - r * 0.32, cy + r * 0.05);
    ctx.lineTo(cx - r * 0.02, cy + r * 0.05);
    ctx.lineTo(cx - r * 0.14, cy + r * 0.52);
    ctx.lineTo(cx + r * 0.34, cy - r * 0.08);
    ctx.lineTo(cx + r * 0.02, cy - r * 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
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
  flash: boolean,
  tier: 1 | 2 | 3 = 1
) {
  const accent =
    defId === 'hero_post_titan'
      ? '#F59E0B'
      : defId === 'hero_post_valkyrie'
        ? '#E879F9'
        : '#34D399';
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, accent, flash);

  // Fortified Drop-Pod Outpost Bunker Pad (brighter titanium deck + hero-class accent rim)
  const pad = draw25DVolumeBox(
    ctx,
    fx + fw * 0.1,
    fy + fh * 0.12,
    fw * 0.8,
    fh * 0.76,
    u * 0.14,
    {
      roofTop: '#526887',
      roofMid: '#3B4F6B',
      roofBot: '#26354C',
      wallTop: '#213047',
      wallBot: '#0D1524',
      rim: accent,
    },
    flash,
    { radius: 4, ribs: 2, gate: { widthRatio: 0.34, color: '#0A0F1A' }, castShadow: true }
  );

  const cx = pad.rx + pad.rw / 2;
  const cy = pad.ry + pad.rh / 2;
  const heroPulse = 0.72 + Math.sin(time * 2.5) * 0.16;

  drawRadialBloom(ctx, cx, cy, u * 0.34, accent, 'rgba(0,0,0,0)', heroPulse * 0.32);

  // Recessed armored drop-bay ring (+ Tier 2/3 corner beacons & outer holo-ring)
  ctx.fillStyle = '#0D1526';
  ctx.strokeStyle = tier >= 3 ? '#FDE047' : accent;
  ctx.lineWidth = tier >= 2 ? 1.7 : 1.45;
  drawPolygon(ctx, cx, cy, u * 0.23, 6, Math.PI / 6);
  ctx.fill();
  ctx.stroke();

  if (tier >= 2) {
    for (const [bx, by] of [
      [pad.rx + 4, pad.ry + 4],
      [pad.rx + pad.rw - 4, pad.ry + 4],
      [pad.rx + 4, pad.ry + pad.rh - 4],
      [pad.rx + pad.rw - 4, pad.ry + pad.rh - 4],
    ]) {
      ctx.fillStyle = tier >= 3 ? '#FDE047' : accent;
      ctx.beginPath();
      ctx.arc(bx, by, Math.max(1.5, u * 0.032), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (tier >= 3) {
    ctx.strokeStyle = `${accent}99`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(cx, cy, u * 0.3, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Crisp class insignia
  ctx.strokeStyle = '#F8FAFC';
  ctx.fillStyle = accent;
  ctx.lineWidth = 1.15;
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
