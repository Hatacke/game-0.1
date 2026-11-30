import { GridStructureId } from '../types/game';

export interface BaseStructureRenderOptions {
  defId: GridStructureId;
  x: number; // top-left pixel x
  y: number; // top-left pixel y
  w: number; // pixel width (1x1 = cell, 2x2 = 2*cell)
  h: number; // pixel height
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
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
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

function drawRadialBloom(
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
  g.addColorStop(0.5, outer);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function makePlateGradient(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  top: string,
  mid: string,
  bot: string,
  flash: boolean
): string | CanvasGradient {
  if (flash) return '#FFFFFF';
  const g = ctx.createLinearGradient(x, y, x + w * 0.65, y + h);
  g.addColorStop(0, top);
  g.addColorStop(0.55, mid);
  g.addColorStop(1, bot);
  return g;
}

export function drawBaseStructureCanvas(
  ctx: CanvasRenderingContext2D,
  opts: BaseStructureRenderOptions
) {
  const {
    defId,
    x,
    y,
    w,
    h,
    level,
    time,
    specId,
    overclocked = false,
    selected = false,
    aimAngle = -Math.PI / 2,
    hitFlash = 0,
    hasShield = false,
    trapTriggered = false,
    wallNeighbors,
    compact = false,
    defenseMode = false,
    muzzleFlash = 0,
  } = opts;

  const tier: 1 | 2 | 3 = level >= 7 ? 3 : level >= 4 ? 2 : 1;
  const flash = hitFlash > 0.05;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const u = Math.min(w, h); // unit cell size in px (approx 24..40)

  ctx.save();

  // Connected Energy Wall receives specialized architectural wall rendering
  if (defId === 'energy_wall') {
    drawEnergyWallStructure(ctx, {
      x,
      y,
      w,
      h,
      cx,
      cy,
      u,
      tier,
      level,
      time,
      specId,
      overclocked,
      selected,
      flash,
      hasShield,
      wallNeighbors,
    });
    ctx.restore();
    return;
  }

  const isCombatBuilding =
    defId === 'command_center' ||
    defId === 'turret_perimeter' ||
    defId === 'laser_tower' ||
    defId === 'mortar_battery' ||
    defId === 'dome_generator' ||
    defId === 'emp_mine' ||
    defId === 'cryo_trap';

  // In defense combat mode, calm economy/support structures so defense turrets & CC pop immediately
  if (defenseMode && !isCombatBuilding) {
    ctx.globalAlpha = 0.62;
  }

  // Layer 0: Selection & Overclock underglow
  if (overclocked) {
    const pulse = 0.55 + Math.sin(time * 7) * 0.25;
    drawRadialBloom(ctx, cx, cy, u * 0.72, 'rgba(250,204,21,0.35)', 'rgba(245,158,11,0.12)', pulse);
  }
  if (selected) {
    ctx.save();
    ctx.strokeStyle = '#5EEAD4';
    ctx.lineWidth = Math.max(1.5, u * 0.06);
    ctx.setLineDash([4, 3]);
    roundRectPath(ctx, x - 2, y - 2, w + 4, h + 4, u * 0.18);
    ctx.stroke();
    ctx.restore();
  }

  // Layer 1: Ground Drop Shadow + Titanium-Concrete Beveled Foundation
  const pad = Math.max(1.5, u * 0.07);
  const bx = x + pad;
  const by = y + pad;
  const bw = w - pad * 2;
  const bh = h - pad * 2;

  // Offset drop shadow for 2.5D depth
  ctx.fillStyle = 'rgba(2, 6, 23, 0.62)';
  roundRectPath(ctx, bx + u * 0.06, by + u * 0.09, bw, bh, u * 0.16);
  ctx.fill();

  // Foundation slab
  const basePlateTop = tier === 3 ? '#334155' : tier === 2 ? '#273549' : '#1E293B';
  const basePlateBot = '#090F1C';
  ctx.fillStyle = makePlateGradient(ctx, bx, by, bw, bh, basePlateTop, '#162033', basePlateBot, flash);
  roundRectPath(ctx, bx, by, bw, bh, u * 0.15);
  ctx.fill();

  // Bevel rim + tier trim
  const trimColor = flash
    ? '#FFFFFF'
    : tier === 3
      ? '#FACC15'
      : tier === 2
        ? '#38BDF8'
        : '#475569';
  ctx.strokeStyle = trimColor;
  ctx.lineWidth = tier === 3 ? 1.5 : tier === 2 ? 1.2 : 1.0;
  roundRectPath(ctx, bx, by, bw, bh, u * 0.15);
  ctx.stroke();

  // Corner titanium anchor bolts on Tier 2+
  if (tier >= 2 && !compact) {
    const boltOff = u * 0.1;
    ctx.fillStyle = tier === 3 ? '#FDE047' : '#94A3B8';
    for (const [rx, ry] of [
      [bx + boltOff, by + boltOff],
      [bx + bw - boltOff, by + boltOff],
      [bx + boltOff, by + bh - boltOff],
      [bx + bw - boltOff, by + bh - boltOff],
    ]) {
      ctx.fillRect(rx - 1, ry - 1, 2, 2);
    }
  }

  // Layer 2 & 3: Structure-Specific Multi-Layer Top-Down 2.5D Silhouette
  switch (defId) {
    case 'command_center':
      drawCommandCenter(ctx, bx, by, bw, bh, cx, cy, u, tier, time, specId, flash, compact);
      break;
    case 'alloy_factory':
      drawAlloyFactory(ctx, bx, by, bw, bh, cx, cy, u, tier, time, specId, flash, compact);
      break;
    case 'energy_reactor':
      drawEnergyReactor(ctx, bx, by, bw, bh, cx, cy, u, tier, time, specId, flash);
      break;
    case 'plasma_synthesizer':
      drawPlasmaSynthesizer(ctx, bx, by, bw, bh, cx, cy, u, tier, time, flash);
      break;
    case 'nano_incubator':
      drawNanoIncubator(ctx, bx, by, bw, bh, cx, cy, u, tier, time, flash);
      break;
    case 'synthesis_lab':
      drawSynthesisLab(ctx, bx, by, bw, bh, cx, cy, u, tier, time, flash);
      break;
    case 'expedition_hangar':
      drawExpeditionHangar(ctx, bx, by, bw, bh, cx, cy, u, tier, time, flash);
      break;
    case 'consumables_workshop':
      drawConsumablesWorkshop(ctx, bx, by, bw, bh, cx, cy, u, tier, time, flash);
      break;
    case 'weapon_forge':
      drawWeaponForge(ctx, bx, by, bw, bh, cx, cy, u, tier, time, flash);
      break;
    case 'radar_array':
      drawRadarArray(ctx, bx, by, bw, bh, cx, cy, u, tier, time, flash);
      break;
    case 'turret_perimeter':
      drawTurretPerimeter(ctx, cx, cy, u, tier, aimAngle, time, flash, muzzleFlash);
      break;
    case 'laser_tower':
      drawLaserTower(ctx, cx, cy, u, tier, aimAngle, time, flash, muzzleFlash);
      break;
    case 'mortar_battery':
      drawMortarBattery(ctx, cx, cy, u, tier, aimAngle, time, flash, muzzleFlash);
      break;
    case 'dome_generator':
      drawDomeGenerator(ctx, cx, cy, u, tier, time, specId, flash);
      break;
    case 'emp_mine':
      drawTrapMine(ctx, cx, cy, u, tier, time, '#F59E0B', '#FEF3C7', trapTriggered, flash);
      break;
    case 'cryo_trap':
      drawTrapMine(ctx, cx, cy, u, tier, time, '#60A5FA', '#E0F2FE', trapTriggered, flash);
      break;
  }

  // Layer 4: Tier 3 Holographic Ring / Elite Edge Highlight + Overclock Spark + Shield
  if (tier === 3 && !compact && defId !== 'emp_mine' && defId !== 'cryo_trap') {
    ctx.save();
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.55)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(cx, cy, Math.min(bw, bh) * 0.48, time * 0.9, time * 0.9 + Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (overclocked && !compact) {
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.4;
    roundRectPath(ctx, bx - 1.5, by - 1.5, bw + 3, bh + 3, u * 0.16);
    ctx.stroke();
  }

  if (hasShield) {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(bw, bh) * 0.56, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Compact level badge on corner for base builder (hidden in defense combat mode for crisp legibility)
  if (!compact && !defenseMode && level > 0 && defId !== 'emp_mine' && defId !== 'cryo_trap') {
    const tagW = Math.max(12, u * 0.34);
    const tagH = Math.max(9, u * 0.25);
    const tx = x + w - tagW - 1;
    const ty = y + h - tagH - 1;
    ctx.fillStyle = 'rgba(2, 6, 23, 0.86)';
    roundRectPath(ctx, tx, ty, tagW, tagH, 3);
    ctx.fill();
    ctx.strokeStyle = tier === 3 ? '#FACC15' : tier === 2 ? '#38BDF8' : '#64748B';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.fillStyle = tier === 3 ? '#FEF08A' : '#E2E8F0';
    ctx.font = `700 ${Math.max(7, Math.round(u * 0.21))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${level}`, tx + tagW / 2, ty + tagH / 2 + 0.5);
  }

  ctx.restore();
}

// ============================================================================
// INDIVIDUAL BUILDING ARTWORK (4-LAYER 2.5D TOP-DOWN)
// ============================================================================

function drawCommandCenter(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  cx: number,
  cy: number,
  u: number,
  tier: 1 | 2 | 3,
  time: number,
  specId: 'a' | 'b' | undefined,
  flash: boolean,
  compact: boolean
) {
  const s = Math.min(bw, bh);
  // Landing pad markings in upper-left & diagonal docking ribs
  ctx.strokeStyle = tier >= 2 ? 'rgba(45, 212, 191, 0.5)' : 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = Math.max(1.2, s * 0.045);
  for (const [dx, dy] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * s * 0.2, cy + dy * s * 0.2);
    ctx.lineTo(cx + dx * s * 0.43, cy + dy * s * 0.43);
    ctx.stroke();
  }

  // Mini Drone Landing Pad on bottom-right corner
  const padX = bx + bw * 0.77;
  const padY = by + bh * 0.77;
  const padR = s * 0.14;
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(padX, padY, padR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (!compact) {
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX - padR * 0.4, padY - padR * 0.4);
    ctx.lineTo(padX - padR * 0.4, padY + padR * 0.4);
    ctx.moveTo(padX + padR * 0.4, padY - padR * 0.4);
    ctx.lineTo(padX + padR * 0.4, padY + padR * 0.4);
    ctx.moveTo(padX - padR * 0.4, padY);
    ctx.lineTo(padX + padR * 0.4, padY);
    ctx.stroke();
  }

  // Second-story elevated octagonal citadel deck
  ctx.fillStyle = makePlateGradient(
    ctx,
    cx - s * 0.34,
    cy - s * 0.34,
    s * 0.68,
    s * 0.68,
    tier === 3 ? '#0F766E' : '#1E293B',
    '#0F172A',
    '#020617',
    flash
  );
  ctx.strokeStyle = flash ? '#FFFFFF' : specId === 'a' ? '#FB7185' : tier === 3 ? '#FDE047' : '#2DD4BF';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI * 2 * i) / 8 + Math.PI / 8;
    const rx = cx + Math.cos(a) * s * 0.35;
    const ry = cy + Math.sin(a) * s * 0.35;
    if (i === 0) ctx.moveTo(rx, ry);
    else ctx.lineTo(rx, ry);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing viewport windows on citadel facade
  const winGlow = 0.65 + Math.sin(time * 3.5) * 0.25;
  ctx.fillStyle = `rgba(94, 234, 212, ${winGlow})`;
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI / 2) * i;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * s * 0.25, cy + Math.sin(a) * s * 0.25, Math.max(1.5, u * 0.05), 0, Math.PI * 2);
    ctx.fill();
  }

  // Central glass dome + spinning scanner beam
  drawRadialBloom(ctx, cx, cy, s * 0.26, 'rgba(94,234,212,0.85)', 'rgba(20,184,166,0.22)', 0.9);
  ctx.fillStyle = flash ? '#FFFFFF' : '#134E4A';
  ctx.strokeStyle = '#99F6E4';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, s * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rotating roof scanner needle
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(time * 1.9);
  ctx.strokeStyle = '#F0FDFA';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(s * 0.16, 0);
  ctx.stroke();
  ctx.fillStyle = '#5EEAD4';
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawAlloyFactory(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  cx: number,
  cy: number,
  u: number,
  tier: 1 | 2 | 3,
  time: number,
  specId: 'a' | 'b' | undefined,
  flash: boolean,
  compact: boolean
) {
  // Twin industrial roofs + ribbed smelter bay
  ctx.fillStyle = makePlateGradient(ctx, bx + u * 0.08, by + u * 0.12, bw - u * 0.16, bh - u * 0.24, '#451A03', '#292524', '#0C0A09', flash);
  ctx.strokeStyle = flash ? '#FFFFFF' : '#F59E0B';
  ctx.lineWidth = 1.1;
  roundRectPath(ctx, bx + u * 0.08, by + u * 0.12, bw - u * 0.16, bh - u * 0.24, u * 0.08);
  ctx.fill();
  ctx.stroke();

  // Conveyor / pipe strip along bottom
  ctx.fillStyle = '#334155';
  ctx.fillRect(bx + u * 0.12, by + bh - u * 0.2, bw - u * 0.24, u * 0.1);
  if (!compact) {
    const ingotX = bx + u * 0.14 + ((time * 18) % Math.max(4, bw - u * 0.34));
    ctx.fillStyle = '#FBBF24';
    ctx.fillRect(ingotX, by + bh - u * 0.18, u * 0.09, u * 0.06);
  }

  // Twin glowing blast furnaces
  const glowPulse = 0.72 + Math.sin(time * 5.2) * 0.25;
  for (const fx of [cx - bw * 0.2, cx + bw * 0.2]) {
    const fy = cy - bh * 0.06;
    drawRadialBloom(ctx, fx, fy, u * 0.22, 'rgba(253,224,71,0.85)', 'rgba(245,158,11,0.3)', glowPulse);
    ctx.fillStyle = '#1C1917';
    ctx.strokeStyle = specId === 'a' ? '#FDE047' : '#FB923C';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(fx, fy, u * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = flash ? '#FFFFFF' : '#FDE047';
    ctx.beginPath();
    ctx.arc(fx, fy, u * 0.06, 0, Math.PI * 2);
    ctx.fill();

    // Animated steam/spark particle rising
    if (!compact && tier >= 1) {
      const pPhase = (time * 1.4 + (fx < cx ? 0 : 0.5)) % 1;
      ctx.fillStyle = `rgba(254, 240, 138, ${1 - pPhase})`;
      ctx.beginPath();
      ctx.arc(fx + Math.sin(time * 6 + fx) * 1.5, fy - pPhase * u * 0.22, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawEnergyReactor(
  ctx: CanvasRenderingContext2D,
  _bx: number,
  _by: number,
  _bw: number,
  _bh: number,
  cx: number,
  cy: number,
  u: number,
  tier: 1 | 2 | 3,
  time: number,
  specId: 'a' | 'b' | undefined,
  flash: boolean
) {
  // 4 radial heat-sink coils
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = Math.max(1.6, u * 0.08);
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI / 2) * i + Math.PI / 4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * u * 0.18, cy + Math.sin(a) * u * 0.18);
    ctx.lineTo(cx + Math.cos(a) * u * 0.38, cy + Math.sin(a) * u * 0.38);
    ctx.stroke();
  }

  // Tokamak outer housing ring
  ctx.fillStyle = flash ? '#FFFFFF' : '#082F49';
  ctx.strokeStyle = specId === 'a' ? '#FDE047' : '#38BDF8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, u * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Spinning plasma containment ring
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(time * (2.6 + tier * 0.7));
  ctx.strokeStyle = '#7DD3FC';
  ctx.lineWidth = 2.0;
  ctx.setLineDash([u * 0.15, u * 0.09]);
  ctx.beginPath();
  ctx.arc(0, 0, u * 0.21, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Bright core
  drawRadialBloom(ctx, cx, cy, u * 0.26, 'rgba(224,242,254,0.95)', 'rgba(56,189,248,0.45)', 0.9);
  ctx.fillStyle = flash ? '#FFFFFF' : '#E0F2FE';
  ctx.beginPath();
  ctx.arc(cx, cy, u * 0.1, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlasmaSynthesizer(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  cx: number,
  cy: number,
  u: number,
  tier: 1 | 2 | 3,
  time: number,
  flash: boolean
) {
  // Base manifold cables linking 3 flasks
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - bw * 0.24, cy + bh * 0.1);
  ctx.lineTo(cx, cy - bh * 0.14);
  ctx.lineTo(cx + bw * 0.24, cy + bh * 0.1);
  ctx.closePath();
  ctx.stroke();

  const flasks: Array<[number, number, string]> = [
    [cx - bw * 0.22, cy + bh * 0.1, '#38BDF8'],
    [cx + bw * 0.22, cy + bh * 0.1, '#A78BFA'],
    [cx, cy - bh * 0.15, tier >= 2 ? '#67E8F9' : '#38BDF8'],
  ];

  flasks.forEach(([fx, fy, col], idx) => {
    const pulse = 0.65 + Math.sin(time * 4.5 + idx * 1.4) * 0.3;
    drawRadialBloom(ctx, fx, fy, u * 0.17, 'rgba(224,242,254,0.7)', `${col}55`, pulse);
    ctx.fillStyle = flash ? '#FFFFFF' : '#0F172A';
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(fx, fy, u * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(fx, fy, u * 0.055, 0, Math.PI * 2);
    ctx.fill();
  });
  void bx;
  void by;
}

function drawNanoIncubator(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  cx: number,
  cy: number,
  u: number,
  tier: 1 | 2 | 3,
  time: number,
  flash: boolean
) {
  // Ribbed bio-greenhouse roof
  ctx.fillStyle = flash ? '#FFFFFF' : '#022C22';
  ctx.strokeStyle = '#34D399';
  ctx.lineWidth = 1.3;
  roundRectPath(ctx, bx + u * 0.11, by + u * 0.11, bw - u * 0.22, bh - u * 0.22, u * 0.22);
  ctx.fill();
  ctx.stroke();

  // Structural ribs over bio dome
  ctx.strokeStyle = 'rgba(110, 231, 183, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx, by + u * 0.12);
  ctx.lineTo(cx, by + bh - u * 0.12);
  ctx.moveTo(bx + u * 0.12, cy);
  ctx.lineTo(bx + bw - u * 0.12, cy);
  ctx.stroke();

  drawRadialBloom(ctx, cx, cy, u * 0.25, 'rgba(167,243,208,0.65)', 'rgba(16,185,129,0.2)', 0.9);

  // Circulating luminous nanite motes
  const count = tier >= 2 ? 4 : 3;
  ctx.fillStyle = '#A7F3D0';
  for (let i = 0; i < count; i++) {
    const a = time * 2.4 + (i * Math.PI * 2) / count;
    const nx = cx + Math.cos(a) * u * 0.17;
    const ny = cy + Math.sin(a) * u * 0.17;
    ctx.beginPath();
    ctx.arc(nx, ny, Math.max(1.3, u * 0.045), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSynthesisLab(
  ctx: CanvasRenderingContext2D,
  _bx: number,
  _by: number,
  _bw: number,
  _bh: number,
  cx: number,
  cy: number,
  u: number,
  tier: 1 | 2 | 3,
  time: number,
  flash: boolean
) {
  // Hexagonal glass research chamber
  ctx.fillStyle = flash ? '#FFFFFF' : '#1E1B4B';
  ctx.strokeStyle = '#A78BFA';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 6;
    const px = cx + Math.cos(a) * u * 0.32;
    const py = cy + Math.sin(a) * u * 0.32;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Floating rotating holo-crystal in center
  drawRadialBloom(ctx, cx, cy, u * 0.26, 'rgba(233,213,255,0.85)', 'rgba(167,139,250,0.32)', 0.9);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(time * (1.5 + tier * 0.3));
  ctx.fillStyle = flash ? '#FFFFFF' : '#DDD6FE';
  ctx.beginPath();
  ctx.moveTo(0, -u * 0.15);
  ctx.lineTo(u * 0.11, 0);
  ctx.lineTo(0, u * 0.15);
  ctx.lineTo(-u * 0.11, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawExpeditionHangar(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  cx: number,
  cy: number,
  u: number,
  tier: 1 | 2 | 3,
  time: number,
  flash: boolean
) {
  // Flight runway tarmac with hazard chevrons
  ctx.fillStyle = flash ? '#FFFFFF' : '#0F172A';
  ctx.fillRect(bx + u * 0.1, by + u * 0.12, bw - u * 0.2, bh - u * 0.24);
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(bx + u * 0.12, by + u * 0.16);
  ctx.lineTo(bx + bw - u * 0.12, by + u * 0.16);
  ctx.moveTo(bx + u * 0.12, by + bh - u * 0.16);
  ctx.lineTo(bx + bw - u * 0.12, by + bh - u * 0.16);
  ctx.stroke();

  // Bay armor doors on left/right
  ctx.fillStyle = '#1E293B';
  ctx.strokeStyle = '#2DD4BF';
  ctx.lineWidth = 1;
  ctx.fillRect(bx + u * 0.08, by + u * 0.2, u * 0.15, bh - u * 0.4);
  ctx.fillRect(bx + bw - u * 0.23, by + u * 0.2, u * 0.15, bh - u * 0.4);

  // Parked / idling scout drone silhouette on runway
  const bob = Math.sin(time * 3.5) * (tier >= 2 ? 1.2 : 0.5);
  ctx.fillStyle = '#2DD4BF';
  ctx.beginPath();
  ctx.moveTo(cx, cy - u * 0.15 + bob);
  ctx.lineTo(cx + u * 0.13, cy + u * 0.1 + bob);
  ctx.lineTo(cx, cy + u * 0.04 + bob);
  ctx.lineTo(cx - u * 0.13, cy + u * 0.1 + bob);
  ctx.closePath();
  ctx.fill();
}

function drawConsumablesWorkshop(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  cx: number,
  cy: number,
  u: number,
  tier: 1 | 2 | 3,
  time: number,
  flash: boolean
) {
  ctx.fillStyle = flash ? '#FFFFFF' : '#1E293B';
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 1.2;
  roundRectPath(ctx, bx + u * 0.12, by + u * 0.12, bw - u * 0.24, bh - u * 0.24, 4);
  ctx.fill();
  ctx.stroke();

  // Assembly arm / crane rotating slightly
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.sin(time * 2.2) * 0.45);
  ctx.strokeStyle = tier >= 2 ? '#FDE047' : '#FBBF24';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-u * 0.2, 0);
  ctx.lineTo(u * 0.2, 0);
  ctx.moveTo(0, -u * 0.2);
  ctx.lineTo(0, u * 0.2);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#34D399';
  ctx.beginPath();
  ctx.arc(cx, cy, u * 0.08, 0, Math.PI * 2);
  ctx.fill();
}

function drawWeaponForge(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  cx: number,
  cy: number,
  u: number,
  _tier: 1 | 2 | 3,
  time: number,
  flash: boolean
) {
  ctx.fillStyle = flash ? '#FFFFFF' : '#431407';
  ctx.strokeStyle = '#FB923C';
  ctx.lineWidth = 1.3;
  roundRectPath(ctx, bx + u * 0.12, by + u * 0.14, bw - u * 0.24, bh - u * 0.28, 3);
  ctx.fill();
  ctx.stroke();

  // Molten crucible channel + anvil silhouette
  const glow = 0.7 + Math.sin(time * 6) * 0.3;
  drawRadialBloom(ctx, cx, cy, u * 0.22, 'rgba(254,215,170,0.85)', 'rgba(251,146,60,0.3)', glow);
  ctx.fillStyle = '#FDBA74';
  ctx.fillRect(cx - u * 0.18, cy - u * 0.05, u * 0.36, u * 0.1);
  ctx.fillStyle = '#FFF7ED';
  ctx.fillRect(cx - u * 0.06, cy - u * 0.13, u * 0.12, u * 0.26);
}

function drawRadarArray(
  ctx: CanvasRenderingContext2D,
  _bx: number,
  _by: number,
  _bw: number,
  _bh: number,
  cx: number,
  cy: number,
  u: number,
  tier: 1 | 2 | 3,
  time: number,
  flash: boolean
) {
  // Concentric radar dish rings
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, u * 0.31, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = flash ? '#FFFFFF' : '#064E3B';
  ctx.strokeStyle = '#34D399';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(cx, cy, u * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rotating radar sweep sector + dish arm
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(time * (2.2 + tier * 0.4));
  ctx.fillStyle = 'rgba(52, 211, 153, 0.28)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, u * 0.32, -0.45, 0.45);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#A7F3D0';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(u * 0.28, 0);
  ctx.stroke();
  ctx.restore();
}

function drawTurretPerimeter(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  u: number,
  tier: 1 | 2 | 3,
  aimAngle: number,
  _time: number,
  flash: boolean,
  muzzleFlash = 0
) {
  // Armored turret mount ring
  ctx.fillStyle = flash ? '#FFFFFF' : '#1E293B';
  ctx.strokeStyle = '#FB7185';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, u * 0.27, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rotating twin-barrel vulcan head
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(aimAngle);
  const recoil = muzzleFlash > 0 ? Math.min(1, muzzleFlash * 6) * u * 0.06 : 0;
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(-recoil, -u * 0.115, u * 0.45, u * 0.075);
  ctx.fillRect(-recoil, u * 0.04, u * 0.45, u * 0.075);
  ctx.fillStyle = tier >= 2 ? '#FDA4AF' : '#FB7185';
  ctx.fillRect(u * 0.36 - recoil, -u * 0.115, u * 0.09, u * 0.075);
  ctx.fillRect(u * 0.36 - recoil, u * 0.04, u * 0.09, u * 0.075);

  // Muzzle flash burst
  if (muzzleFlash > 0.01) {
    const mf = Math.min(1, muzzleFlash * 7);
    ctx.fillStyle = `rgba(254, 240, 138, ${mf})`;
    ctx.beginPath();
    ctx.moveTo(u * 0.44, -u * 0.08);
    ctx.lineTo(u * (0.64 + mf * 0.14), -u * 0.08);
    ctx.lineTo(u * 0.48, -u * 0.01);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(u * 0.44, u * 0.08);
    ctx.lineTo(u * (0.64 + mf * 0.14), u * 0.08);
    ctx.lineTo(u * 0.48, u * 0.01);
    ctx.closePath();
    ctx.fill();
    drawRadialBloom(ctx, u * 0.48, 0, u * 0.28, 'rgba(255,255,255,0.95)', 'rgba(251,113,133,0.45)', mf);
  }

  ctx.fillStyle = flash ? '#FFFFFF' : '#9F1239';
  ctx.strokeStyle = '#FECDD3';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(0, 0, u * 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawLaserTower(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  u: number,
  tier: 1 | 2 | 3,
  aimAngle: number,
  time: number,
  flash: boolean,
  muzzleFlash = 0
) {
  ctx.fillStyle = flash ? '#FFFFFF' : '#082F49';
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i;
    const px = cx + Math.cos(a) * u * 0.28;
    const py = cy + Math.sin(a) * u * 0.28;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rotating prism emitter
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(aimAngle);
  ctx.fillStyle = '#0EA5E9';
  ctx.strokeStyle = '#BAE6FD';
  ctx.lineWidth = 0.8;
  ctx.fillRect(0, -u * 0.065, u * 0.41, u * 0.13);
  ctx.strokeRect(0, -u * 0.065, u * 0.41, u * 0.13);
  const pulse = 0.75 + Math.sin(time * 9) * 0.25;
  ctx.fillStyle = muzzleFlash > 0.01 ? '#FFFFFF' : tier >= 2 ? `rgba(224,242,254,${pulse})` : '#A5F3FC';
  ctx.beginPath();
  ctx.arc(u * 0.41, 0, u * (muzzleFlash > 0.01 ? 0.11 : 0.075), 0, Math.PI * 2);
  ctx.fill();
  if (muzzleFlash > 0.01) {
    drawRadialBloom(ctx, u * 0.42, 0, u * 0.3, 'rgba(255,255,255,0.95)', 'rgba(56,189,248,0.55)', Math.min(1, muzzleFlash * 6));
  }
  ctx.restore();

  drawRadialBloom(ctx, cx, cy, u * 0.22, 'rgba(165,243,252,0.9)', 'rgba(34,211,238,0.3)', 0.95);
}

function drawMortarBattery(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  u: number,
  tier: 1 | 2 | 3,
  aimAngle: number,
  _time: number,
  flash: boolean,
  muzzleFlash = 0
) {
  // Heavy braced chassis
  ctx.fillStyle = flash ? '#FFFFFF' : '#292524';
  ctx.strokeStyle = '#FB923C';
  ctx.lineWidth = 1.6;
  roundRectPath(ctx, cx - u * 0.29, cy - u * 0.29, u * 0.58, u * 0.58, 4);
  ctx.fill();
  ctx.stroke();

  // Thick artillery barrel
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(aimAngle);
  const recoil = muzzleFlash > 0 ? Math.min(1, muzzleFlash * 5) * u * 0.09 : 0;
  ctx.fillStyle = '#57534E';
  ctx.strokeStyle = '#FED7AA';
  ctx.lineWidth = 1.3;
  ctx.fillRect(-u * 0.08 - recoil, -u * 0.12, u * 0.48, u * 0.24);
  ctx.strokeRect(-u * 0.08 - recoil, -u * 0.12, u * 0.48, u * 0.24);
  if (muzzleFlash > 0.01) {
    const mf = Math.min(1, muzzleFlash * 5.5);
    drawRadialBloom(ctx, u * 0.44, 0, u * 0.36, 'rgba(254,249,195,0.95)', 'rgba(249,115,22,0.55)', mf);
  }
  ctx.fillStyle = tier >= 2 ? '#FDE047' : '#FB923C';
  ctx.beginPath();
  ctx.arc(0, 0, u * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDomeGenerator(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  u: number,
  tier: 1 | 2 | 3,
  time: number,
  specId: 'a' | 'b' | undefined,
  flash: boolean
) {
  const pulse = 0.65 + Math.sin(time * 4) * 0.25;
  drawRadialBloom(ctx, cx, cy, u * 0.34, 'rgba(165,243,252,0.8)', 'rgba(56,189,248,0.25)', pulse);

  ctx.strokeStyle = specId === 'a' ? '#FACC15' : '#38BDF8';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, u * 0.27, 0, Math.PI * 2);
  ctx.stroke();

  // 3 shield pylons around central orb
  for (let i = 0; i < 3; i++) {
    const a = time * (tier >= 2 ? 1.2 : 0.6) + (i * Math.PI * 2) / 3;
    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * u * 0.22, cy + Math.sin(a) * u * 0.22, u * 0.055, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = flash ? '#FFFFFF' : '#BAE6FD';
  ctx.beginPath();
  ctx.arc(cx, cy, u * 0.11, 0, Math.PI * 2);
  ctx.fill();
}

function drawTrapMine(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  u: number,
  _tier: 1 | 2 | 3,
  time: number,
  primary: string,
  core: string,
  triggered: boolean,
  flash: boolean
) {
  const alpha = triggered ? 0.35 : 0.95;
  ctx.save();
  ctx.globalAlpha *= alpha;
  const blink = 0.6 + Math.sin(time * 7) * 0.35;

  ctx.fillStyle = flash ? '#FFFFFF' : '#0F172A';
  ctx.strokeStyle = primary;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(cx, cy, u * 0.23, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!triggered) {
    drawRadialBloom(ctx, cx, cy, u * 0.2, core, `${primary}44`, blink);
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, u * 0.08, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawEnergyWallStructure(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    w: number;
    h: number;
    cx: number;
    cy: number;
    u: number;
    tier: 1 | 2 | 3;
    level: number;
    time: number;
    specId?: 'a' | 'b';
    overclocked: boolean;
    selected: boolean;
    flash: boolean;
    hasShield: boolean;
    wallNeighbors?: {
      up?: boolean;
      down?: boolean;
      left?: boolean;
      right?: boolean;
    };
  }
) {
  const {
    x,
    y,
    w,
    h,
    cx,
    cy,
    u,
    tier,
    time,
    specId,
    overclocked,
    selected,
    flash,
    hasShield,
    wallNeighbors,
  } = opts;

  const wallCol = flash
    ? '#FFFFFF'
    : specId === 'a'
      ? '#FACC15'
      : tier === 3
        ? '#67E8F9'
        : '#22D3EE';

  const coreCol = flash ? '#FFFFFF' : specId === 'a' ? '#FEF9C3' : '#CFFAFE';
  const pulse = 0.72 + Math.sin(time * 5 + cx * 0.06) * 0.2;
  const glowWidth = Math.max(5, u * 0.22);
  const coreWidth = Math.max(2, u * 0.095);

  const up = !!wallNeighbors?.up;
  const down = !!wallNeighbors?.down;
  const left = !!wallNeighbors?.left;
  const right = !!wallNeighbors?.right;
  const count = (up ? 1 : 0) + (down ? 1 : 0) + (left ? 1 : 0) + (right ? 1 : 0);
  const isStraightLine =
    (count === 2 && ((up && down) || (left && right)));

  // Seamless thin neon energy barrier lines connecting adjacent wall segments
  const drawBeamSegment = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.lineCap = 'round';
    // Outer translucent energy field
    ctx.strokeStyle = wallCol;
    ctx.globalAlpha = 0.28 * pulse;
    ctx.lineWidth = glowWidth;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Crisp neon barrier line
    ctx.strokeStyle = wallCol;
    ctx.globalAlpha = 0.92;
    ctx.lineWidth = coreWidth + 1.1;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Bright inner plasma filament
    ctx.strokeStyle = coreCol;
    ctx.globalAlpha = 0.95;
    ctx.lineWidth = Math.max(1.1, coreWidth * 0.55);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  };

  if (right) drawBeamSegment(cx, cy, x + w + 0.6, cy);
  if (left) drawBeamSegment(cx, cy, x - 0.6, cy);
  if (down) drawBeamSegment(cx, cy, cx, y + h + 0.6);
  if (up) drawBeamSegment(cx, cy, cx, y - 0.6);

  // Isolated wall node gets a short horizontal energy emitter bar
  if (count === 0) {
    drawBeamSegment(cx - u * 0.26, cy, cx + u * 0.26, cy);
  }

  // Minimal sleek anchor pin at corners, junctions, endpoints (or tiny inline emitter on straight segments)
  const pinRadius = isStraightLine ? Math.max(2, u * 0.085) : Math.max(3.2, u * 0.145);
  ctx.fillStyle = flash ? '#FFFFFF' : '#0B1324';
  ctx.strokeStyle = overclocked ? '#FACC15' : selected ? '#F8FAFC' : wallCol;
  ctx.lineWidth = selected ? 1.8 : 1.25;
  ctx.beginPath();
  ctx.arc(cx, cy, pinRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!isStraightLine) {
    ctx.fillStyle = coreCol;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(1.3, pinRadius * 0.45), 0, Math.PI * 2);
    ctx.fill();
  }

  if (hasShield) {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(cx, cy, pinRadius + 3.2, 0, Math.PI * 2);
    ctx.stroke();
  }
}
