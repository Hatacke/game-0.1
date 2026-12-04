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
}

type VisualRole = 'economy' | 'defense' | 'tech';

function getVisualRole(defId: RenderableStructureId): VisualRole {
  switch (defId) {
    case 'alloy_factory':
    case 'plasma_synthesizer':
    case 'nano_incubator':
    case 'diamond_mine':
    case 'alloy_storage':
    case 'plasma_storage':
    case 'nanite_bunker':
    case 'expedition_hangar':
    case 'consumables_workshop':
    case 'repair_dock':
    case 'orbital_lift':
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

function getCategoryRimColor(role: VisualRole, tier: 1 | 2 | 3): string {
  if (role === 'economy') {
    return tier === 3 ? '#F59E0B' : tier === 2 ? '#34D399' : '#B45309';
  }
  if (role === 'defense') {
    return tier === 3 ? '#38BDF8' : tier === 2 ? '#22D3EE' : '#475569';
  }
  // tech / energy: violet-gold
  return tier === 3 ? '#FACC15' : tier === 2 ? '#C084FC' : '#7C3AED';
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

function drawPolygon(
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
  g.addColorStop(0.55, outer);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function makeSteelGradient(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  topCol: string,
  midCol: string,
  botCol: string,
  flash: boolean
): CanvasGradient | string {
  if (flash) return '#FFFFFF';
  const g = ctx.createLinearGradient(x, y, x + w * 0.25, y + h);
  g.addColorStop(0, topCol);
  g.addColorStop(0.5, midCol);
  g.addColorStop(1, botCol);
  return g;
}

function drawTinyLevelBadge(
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
  const fontSize = Math.max(7, Math.min(10, Math.round(u * 0.22)));
  const tagH = Math.max(9.5, fontSize + 3.5);
  const tagW = level >= 10 ? tagH * 1.45 : tagH * 1.15;
  const tx = x + w - tagW - 1.5;
  const ty = y + h - tagH - 1.5;

  ctx.fillStyle = 'rgba(7, 11, 22, 0.88)';
  roundRectPath(ctx, tx, ty, tagW, tagH, 3);
  ctx.fill();

  ctx.strokeStyle =
    tier === 3
      ? '#FACC15'
      : role === 'economy'
        ? 'rgba(245, 158, 11, 0.65)'
        : role === 'defense'
          ? 'rgba(56, 189, 248, 0.7)'
          : 'rgba(192, 132, 252, 0.7)';
  ctx.lineWidth = 0.85;
  ctx.stroke();

  ctx.fillStyle = tier === 3 ? '#FEF08A' : '#E2E8F0';
  ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${level}`, tx + tagW / 2, ty + tagH / 2 + 0.4);
}

// ============================================================================
// MAIN DISPATCHER
// ============================================================================

export interface BaseOutpostTerrainOptions {
  gridSize: number;
  cellPx: number;
  bounds: { min: number; max: number };
  time: number;
  showSharpGrid?: boolean;
  isCombat?: boolean;
}

export function drawBaseOutpostTerrain(
  ctx: CanvasRenderingContext2D,
  opts: BaseOutpostTerrainOptions
) {
  const { gridSize, cellPx, bounds, time, showSharpGrid = false, isCombat = false } = opts;
  const worldPx = gridSize * cellPx;
  const minPx = bounds.min * cellPx;
  const maxPx = (bounds.max + 1) * cellPx;
  const unlockedPx = maxPx - minPx;

  ctx.save();

  // 1. Deep basalt outer rock-slate foundation
  ctx.fillStyle = isCombat ? '#050811' : '#070B14';
  ctx.fillRect(0, 0, worldPx, worldPx);

  // Subtle deterministic basalt rock facets & outer tech seams outside unlocked perimeter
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
        ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
        ctx.fillRect(x0 + 2, y0 + 2, blockPx - 4, blockPx - 4);
      } else if (hash % 5 === 0) {
        ctx.fillStyle = 'rgba(30, 41, 59, 0.25)';
        ctx.fillRect(x0 + 3, y0 + 3, blockPx - 6, blockPx - 6);
      }
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x0, y0, blockPx, blockPx);
      if (hash % 7 === 0) {
        ctx.strokeStyle = 'rgba(51, 65, 85, 0.28)';
        ctx.beginPath();
        ctx.moveTo(x0 + 4, y0 + blockPx * 0.4);
        ctx.lineTo(x0 + blockPx - 5, y0 + blockPx * 0.65);
        ctx.stroke();
      }
    }
  }

  // 2. Brushed dark concrete-metal plates inside unlocked outpost perimeter
  const floorGrad = ctx.createRadialGradient(
    worldPx / 2,
    worldPx / 2,
    cellPx * 2,
    worldPx / 2,
    worldPx / 2,
    unlockedPx * 0.72
  );
  floorGrad.addColorStop(0, isCombat ? '#101B2E' : '#122036');
  floorGrad.addColorStop(1, isCombat ? '#09111F' : '#0B1424');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(minPx, minPx, unlockedPx, unlockedPx);

  // Modular 2x2 concrete-steel slab seams + corner rivets
  for (let cy = bounds.min; cy <= bounds.max; cy += 2) {
    for (let cx = bounds.min; cx <= bounds.max; cx += 2) {
      const px = cx * cellPx;
      const py = cy * cellPx;
      const pw = Math.min(2, bounds.max - cx + 1) * cellPx;
      const ph = Math.min(2, bounds.max - cy + 1) * cellPx;
      if ((cx + cy) % 4 === 0) {
        ctx.fillStyle = 'rgba(30, 41, 59, 0.22)';
        ctx.fillRect(px + 1, py + 1, pw - 2, ph - 2);
      }
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.055)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);
    }
  }

  // 3. Tactical Grid Lines: ultra-faint normally (opacity ~0.08), crisp during placement/drag
  ctx.strokeStyle = showSharpGrid
    ? 'rgba(56, 189, 248, 0.28)'
    : 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = showSharpGrid ? 0.9 : 0.65;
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
    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
    for (let gy = bounds.min + 1; gy <= bounds.max; gy++) {
      for (let gx = bounds.min + 1; gx <= bounds.max; gx++) {
        ctx.fillRect(gx * cellPx - 0.8, gy * cellPx - 0.8, 1.6, 1.6);
      }
    }
  }

  // 4. Unlocked territory perimeter frame & muted corner beacons
  ctx.strokeStyle = isCombat ? 'rgba(244, 63, 94, 0.48)' : 'rgba(45, 212, 191, 0.45)';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(minPx, minPx, unlockedPx, unlockedPx);

  const beaconPulse = 0.55 + Math.sin(time * 2.6) * 0.3;
  const beaconColor = isCombat
    ? `rgba(251, 113, 133, ${beaconPulse})`
    : `rgba(45, 212, 191, ${beaconPulse})`;
  const corners = [
    [minPx, minPx],
    [maxPx, minPx],
    [minPx, maxPx],
    [maxPx, maxPx],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = isCombat ? '#FB7185' : '#2DD4BF';
    ctx.lineWidth = 1.2;
    ctx.fillRect(cx - 4.5, cy - 4.5, 9, 9);
    ctx.strokeRect(cx - 4.5, cy - 4.5, 9, 9);
    ctx.fillStyle = beaconColor;
    ctx.beginPath();
    ctx.arc(cx, cy, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mid-edge perimeter marker pylons
  const midX = (minPx + maxPx) / 2;
  const midY = (minPx + maxPx) / 2;
  ctx.fillStyle = 'rgba(245, 158, 11, 0.55)';
  for (const [mx, my] of [
    [midX, minPx],
    [midX, maxPx],
    [minPx, midY],
    [maxPx, midY],
  ]) {
    ctx.beginPath();
    ctx.arc(mx, my, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Soft peripheral edge vignette
  const vig = ctx.createRadialGradient(
    worldPx / 2,
    worldPx / 2,
    unlockedPx * 0.44,
    worldPx / 2,
    worldPx / 2,
    worldPx * 0.74
  );
  vig.addColorStop(0, 'rgba(2, 6, 23, 0)');
  vig.addColorStop(1, 'rgba(2, 6, 23, 0.68)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, worldPx, worldPx);

  ctx.restore();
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
    fillRatio = 0.58,
  } = opts;

  const tier: 1 | 2 | 3 = level >= 10 ? 3 : level >= 5 ? 2 : 1;
  const flash = hitFlash > 0.05;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const u = Math.min(w, h);

  ctx.save();

  // 1. Sleek Energy Walls & Gates (28-32% thin barrier rail, pylons ONLY on corners/ends)
  if (defId === 'energy_wall' || defId === 'energy_gate') {
    if (defId === 'energy_gate') {
      drawEnergyGateStructure(ctx, { x, y, w, h, cx, cy, u, time, selected, flash, wallNeighbors });
    } else {
      drawEnergyWallStructure(ctx, {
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
      });
    }
    // Wall level shown ONLY when the wall is actively selected!
    if (selected && !compact && !defenseMode && level > 0) {
      drawTinyLevelBadge(ctx, x, y, w, h, u, level, 'defense', tier);
    }
    ctx.restore();
    return;
  }

  // 2. Flat Floor Traps & Mines (40-45% of cell, flat on ground — NO building slab!)
  if (
    defId === 'emp_mine' ||
    defId === 'cryo_trap' ||
    defId === 'plasma_mine' ||
    defId === 'grav_mine'
  ) {
    drawFlatFloorMine(ctx, {
      defId,
      cx,
      cy,
      u,
      time,
      triggered: trapTriggered,
      selected,
      flash,
    });
    if (selected && !compact && !defenseMode && level > 0) {
      drawTinyLevelBadge(ctx, x, y, w, h, u, level, 'defense', tier);
    }
    ctx.restore();
    return;
  }

  const role = getVisualRole(defId);
  const isCombatBuilding = role === 'defense';

  // In defense combat mode, slightly calm economy/support structures so defense perimeter pops
  if (defenseMode && !isCombatBuilding) {
    ctx.globalAlpha = 0.68;
  }

  // Soft category underglow & Overclock highlight
  if (overclocked) {
    const pulse = 0.55 + Math.sin(time * 7) * 0.25;
    drawRadialBloom(ctx, cx, cy, u * 0.68, 'rgba(250,204,21,0.34)', 'rgba(245,158,11,0.1)', pulse);
  }
  if (selected) {
    ctx.save();
    ctx.strokeStyle = '#5EEAD4';
    ctx.lineWidth = Math.max(1.5, u * 0.055);
    ctx.setLineDash([4, 3]);
    roundRectPath(ctx, x - 1.5, y - 1.5, w + 3, h + 3, u * 0.16);
    ctx.stroke();
    ctx.restore();
  }

  // 3. Base Chassis (~76-82% of cell with 10-14% breathing margin): Soft Drop Shadow + Dark-Steel Beveled Plinth
  const pad = compact ? Math.max(1.5, u * 0.08) : Math.max(2.2, u * 0.115);
  const bx = x + pad;
  const by = y + pad;
  const bw = w - pad * 2;
  const bh = h - pad * 2;
  const cornerR = u * 0.15;

  // Soft elevated drop shadow (2.5D height cue)
  ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
  roundRectPath(ctx, bx + u * 0.045, by + u * 0.08, bw, bh, cornerR);
  ctx.fill();

  // Dark-steel beveled foundation plate (except circular/octagonal turrets which draw custom base)
  const usesCustomBase =
    defId === 'turret_perimeter' ||
    defId === 'mortar_battery' ||
    defId === 'energy_reactor' ||
    defId === 'dome_generator' ||
    defId === 'cryo_tower' ||
    defId === 'tesla_coil' ||
    defId === 'rail_tower' ||
    defId === 'inferno_emitter' ||
    defId === 'overclock_tower';

  if (!usesCustomBase) {
    ctx.fillStyle = makeSteelGradient(
      ctx,
      bx,
      by,
      bw,
      bh,
      '#243247',
      '#131D2E',
      '#0B1220',
      flash
    );
    roundRectPath(ctx, bx, by, bw, bh, cornerR);
    ctx.fill();

    // Crisp category color-coded perimeter trim
    ctx.strokeStyle = flash ? '#FFFFFF' : getCategoryRimColor(role, tier);
    ctx.lineWidth = tier === 3 ? 1.35 : 1.05;
    roundRectPath(ctx, bx, by, bw, bh, cornerR);
    ctx.stroke();

    // Subtle inner top-edge highlight bevel
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.12)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(bx + cornerR, by + 1);
    ctx.lineTo(bx + bw - cornerR, by + 1);
    ctx.stroke();
  }

  // 4. Iconic High-Readability Building Silhouette
  switch (defId) {
    case 'command_center':
      drawCommandCenter(ctx, bx, by, bw, bh, cx, cy, u, level, tier, time, specId, flash);
      break;
    case 'alloy_factory':
      drawAlloyFactory(ctx, bx, by, bw, bh, u, tier, time, flash);
      break;
    case 'energy_reactor':
      drawEnergyReactor(ctx, cx, cy, u, tier, time, flash);
      break;
    case 'plasma_synthesizer':
      drawPlasmaSynthesizer(ctx, bx, by, bw, bh, cx, cy, u, tier, time, flash);
      break;
    case 'nano_incubator':
      drawNanoIncubator(ctx, cx, cy, u, tier, time, flash);
      break;
    case 'diamond_mine':
      drawDiamondMine(ctx, bx, by, bw, bh, cx, cy, u, tier, time, flash);
      break;
    case 'alloy_storage':
      drawAlloyStorage(ctx, bx, by, bw, bh, u, fillRatio, time, flash);
      break;
    case 'plasma_storage':
      drawPlasmaStorage(ctx, bx, by, bw, bh, u, fillRatio, time, flash);
      break;
    case 'nanite_bunker':
      drawNaniteBunker(ctx, bx, by, bw, bh, cx, cy, u, fillRatio, time, flash);
      break;
    case 'synthesis_lab':
      drawSynthesisLab(ctx, bx, by, bw, bh, cx, cy, u, tier, time, flash);
      break;
    case 'expedition_hangar':
      drawExpeditionHangar(ctx, bx, by, bw, bh, cx, cy, u, time, flash);
      break;
    case 'consumables_workshop':
    case 'repair_dock':
      drawRepairDock(ctx, bx, by, bw, bh, cx, cy, u, time, flash);
      break;
    case 'weapon_forge':
      drawWeaponForge(ctx, bx, by, bw, bh, cx, cy, u, time, flash);
      break;
    case 'radar_array':
    case 'trade_terminal':
      drawRadarArray(ctx, cx, cy, u, tier, time, flash);
      break;
    case 'early_warning_radar':
      drawEarlyWarningRadar(ctx, bx, by, bw, bh, cx, cy, u, time, flash);
      break;
    case 'energy_storage':
      drawEnergyStorage(ctx, bx, by, bw, bh, u, time, flash);
      break;
    case 'orbital_lift':
      drawOrbitalLift(ctx, bx, by, bw, bh, cx, cy, u, time, flash);
      break;
    case 'turret_perimeter':
      drawPulseTurret(ctx, cx, cy, u, tier, aimAngle, flash, muzzleFlash);
      break;
    case 'mortar_battery':
      drawPlasmaMortar(ctx, cx, cy, u, tier, aimAngle, time, flash, muzzleFlash);
      break;
    case 'laser_tower':
      drawLaserOrCryoTower(ctx, cx, cy, u, tier, aimAngle, time, specId, flash, muzzleFlash);
      break;
    case 'cryo_tower':
      drawCryoTower(ctx, cx, cy, u, time, flash, muzzleFlash);
      break;
    case 'tesla_coil':
      drawTeslaCoil(ctx, cx, cy, u, time, flash, muzzleFlash);
      break;
    case 'rail_tower':
      drawRailTower(ctx, cx, cy, u, aimAngle, time, flash, muzzleFlash);
      break;
    case 'flame_bunker':
      drawFlameBunker(ctx, bx, by, bw, bh, cx, cy, u, aimAngle, time, flash, muzzleFlash);
      break;
    case 'inferno_emitter':
      drawInfernoEmitter(ctx, cx, cy, u, aimAngle, time, flash, muzzleFlash);
      break;
    case 'overclock_tower':
      drawOverclockTower(ctx, cx, cy, u, time, flash);
      break;
    case 'seismic_generator':
      drawSeismicGenerator(ctx, bx, by, bw, bh, cx, cy, u, time, flash);
      break;
    case 'interceptor_station':
      drawInterceptorStation(ctx, cx, cy, u, aimAngle, time, flash, muzzleFlash);
      break;
    case 'dome_generator':
      drawDomeGenerator(ctx, cx, cy, u, tier, time, specId, flash);
      break;
    case 'hero_post_titan':
    case 'hero_post_valkyrie':
    case 'hero_post_nova':
      drawHeroPostPlatform(ctx, defId, bx, by, bw, bh, cx, cy, u, tier, time, flash);
      break;
  }

  // Overclock crisp gold corner frame
  if (overclocked && !compact) {
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.25;
    roundRectPath(ctx, bx - 1.2, by - 1.2, bw + 2.4, bh + 2.4, cornerR);
    ctx.stroke();
  }

  // Active Shield bubble overlay
  if (hasShield) {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.1)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(bw, bh) * 0.54, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Clean tiny level badge ONLY on primary buildings & turrets (hidden in thumbnails & defense combat)
  if (!compact && !defenseMode && level > 0) {
    drawTinyLevelBadge(ctx, x, y, w, h, u, level, role, tier);
  }

  ctx.restore();
}

// ============================================================================
// 1. SLEEK ENERGY WALLS & ENERGY GATES (28-32% WIDTH, CORNER PYLONS ONLY)
// ============================================================================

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
  const { x, y, w, h, cx, cy, u, tier, time, specId, overclocked, selected, flash, hasShield, wallNeighbors } =
    opts;

  const up = !!wallNeighbors?.up;
  const down = !!wallNeighbors?.down;
  const left = !!wallNeighbors?.left;
  const right = !!wallNeighbors?.right;
  const count = (up ? 1 : 0) + (down ? 1 : 0) + (left ? 1 : 0) + (right ? 1 : 0);

  // Straight segment = exactly 2 opposite neighbors -> NO pylon block!
  const isStraight = count === 2 && ((up && down) || (left && right));

  // Total rail thickness strictly ~30% of cell size (28-32%)
  const railW = Math.max(5.5, u * 0.30);
  const filamentW = Math.max(1.6, u * 0.085);
  const energyCol = flash
    ? '#FFFFFF'
    : specId === 'a'
      ? '#FACC15'
      : tier === 3
        ? '#5EEAD4'
        : '#2DD4BF';
  const energyCore = flash ? '#FFFFFF' : specId === 'a' ? '#FEF9C3' : '#CCFBF1';
  const pulse = 0.78 + Math.sin(time * 4.5 + (cx + cy) * 0.04) * 0.2;

  const drawMetallicRail = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.lineCap = 'butt';
    // Soft ground shadow
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.55)';
    ctx.lineWidth = railW + 1.4;
    ctx.beginPath();
    ctx.moveTo(x1 + 1, y1 + 1.5);
    ctx.lineTo(x2 + 1, y2 + 1.5);
    ctx.stroke();

    // Metallic dark-steel armor rail
    ctx.strokeStyle = flash ? '#FFFFFF' : '#334155';
    ctx.lineWidth = railW;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Recessed dark energy channel
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = railW * 0.52;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Thin glowing turquoise energy filament down the center
    ctx.strokeStyle = energyCol;
    ctx.globalAlpha = 0.85 * pulse;
    ctx.lineWidth = filamentW + 1;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.strokeStyle = energyCore;
    ctx.globalAlpha = 1;
    ctx.lineWidth = Math.max(1, filamentW * 0.55);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };

  // Fuse seamlessly across cell boundaries (+0.7px overlap eliminates hairline seams)
  if (left && right) {
    drawMetallicRail(x - 0.7, cy, x + w + 0.7, cy);
  } else {
    if (left) drawMetallicRail(x - 0.7, cy, cx, cy);
    if (right) drawMetallicRail(cx, cy, x + w + 0.7, cy);
  }
  if (up && down) {
    drawMetallicRail(cx, y - 0.7, cx, y + h + 0.7);
  } else {
    if (up) drawMetallicRail(cx, y - 0.7, cx, cy);
    if (down) drawMetallicRail(cx, cy, cx, y + h + 0.7);
  }

  // Isolated wall draws a crisp centered horizontal barrier segment
  if (count === 0) {
    drawMetallicRail(cx - u * 0.28, cy, cx + u * 0.28, cy);
  }

  // Compact square corner/junction/endpoint pylon (40% of cell) — NEVER on straight walls!
  if (!isStraight) {
    const pSize = u * 0.40;
    ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
    roundRectPath(ctx, cx - pSize / 2 + 1, cy - pSize / 2 + 1.5, pSize, pSize, 2.5);
    ctx.fill();

    ctx.fillStyle = flash ? '#FFFFFF' : '#1E293B';
    ctx.strokeStyle = overclocked ? '#FACC15' : selected ? '#F8FAFC' : '#64748B';
    ctx.lineWidth = selected ? 1.5 : 1.05;
    roundRectPath(ctx, cx - pSize / 2, cy - pSize / 2, pSize, pSize, 2.5);
    ctx.fill();
    ctx.stroke();

    // Tiny square glowing emitter crystal inside pylon
    const coreS = pSize * 0.36;
    ctx.fillStyle = energyCol;
    ctx.fillRect(cx - coreS / 2, cy - coreS / 2, coreS, coreS);
  } else if (selected) {
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 1.25;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  }

  if (hasShield) {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(cx, cy, u * 0.3, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawEnergyGateStructure(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    w: number;
    h: number;
    cx: number;
    cy: number;
    u: number;
    time: number;
    selected: boolean;
    flash: boolean;
    wallNeighbors?: { up?: boolean; down?: boolean; left?: boolean; right?: boolean };
  }
) {
  const { x, y, w, h, cx, cy, u, time, selected, flash, wallNeighbors } = opts;
  const vertical = !!(wallNeighbors?.up || wallNeighbors?.down) && !(wallNeighbors?.left || wallNeighbors?.right);
  const railW = Math.max(5.5, u * 0.3);

  ctx.save();
  // Two sleek metallic gate leaves on opposite sides + dashed cyan laser beam across the middle
  ctx.fillStyle = flash ? '#FFFFFF' : '#334155';
  ctx.strokeStyle = selected ? '#F8FAFC' : '#64748B';
  ctx.lineWidth = 1;

  if (vertical) {
    const leafH = h * 0.25;
    ctx.fillRect(cx - railW / 2, y, railW, leafH);
    ctx.strokeRect(cx - railW / 2, y, railW, leafH);
    ctx.fillRect(cx - railW / 2, y + h - leafH, railW, leafH);
    ctx.strokeRect(cx - railW / 2, y + h - leafH, railW, leafH);

    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 2.5]);
    ctx.lineDashOffset = -time * 14;
    ctx.beginPath();
    ctx.moveTo(cx, y + leafH);
    ctx.lineTo(cx, y + h - leafH);
    ctx.stroke();
  } else {
    const leafW = w * 0.25;
    ctx.fillRect(x, cy - railW / 2, leafW, railW);
    ctx.strokeRect(x, cy - railW / 2, leafW, railW);
    ctx.fillRect(x + w - leafW, cy - railW / 2, leafW, railW);
    ctx.strokeRect(x + w - leafW, cy - railW / 2, leafW, railW);

    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 2.5]);
    ctx.lineDashOffset = -time * 14;
    ctx.beginPath();
    ctx.moveTo(x + leafW, cy);
    ctx.lineTo(x + w - leafW, cy);
    ctx.stroke();
  }
  ctx.restore();
}

// ============================================================================
// 2. FLAT FLOOR MINES & TRAPS (40-45% CELL SIZE, FLUSH WITH GROUND)
// ============================================================================

function drawFlatFloorMine(
  ctx: CanvasRenderingContext2D,
  opts: {
    defId: 'emp_mine' | 'cryo_trap' | 'plasma_mine' | 'grav_mine';
    cx: number;
    cy: number;
    u: number;
    time: number;
    triggered: boolean;
    selected: boolean;
    flash: boolean;
  }
) {
  const { defId, cx, cy, u, time, triggered, selected, flash } = opts;
  const r = u * 0.22; // 44% of cell diameter — crisp flat floor plate!
  const pulse = 0.65 + Math.sin(time * 6) * 0.3;

  ctx.save();
  if (triggered) ctx.globalAlpha *= 0.32;

  if (selected) {
    ctx.strokeStyle = '#5EEAD4';
    ctx.lineWidth = 1.1;
    ctx.setLineDash([3, 2]);
    ctx.beginPath();
    ctx.arc(cx, cy, r + 3.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (defId === 'emp_mine') {
    // Small dark hexagon + thin cyan ring + miniature lightning bolt
    ctx.fillStyle = flash ? '#FFFFFF' : '#0F172A';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.1;
    drawPolygon(ctx, cx, cy, r, 6, Math.PI / 6);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = `rgba(56, 189, 248, ${0.45 * pulse})`;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();

    // Crisp miniature lightning bolt
    ctx.fillStyle = '#BAE6FD';
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.08, cy - r * 0.52);
    ctx.lineTo(cx - r * 0.34, cy + r * 0.05);
    ctx.lineTo(cx + r * 0.02, cy + r * 0.05);
    ctx.lineTo(cx - r * 0.12, cy + r * 0.54);
    ctx.lineTo(cx + r * 0.36, cy - r * 0.08);
    ctx.lineTo(cx - r * 0.02, cy - r * 0.08);
    ctx.closePath();
    ctx.fill();
  } else if (defId === 'cryo_trap') {
    // Flat circular frost disk + crisp 6-branch blue snowflake
    ctx.fillStyle = flash ? '#FFFFFF' : '#0C192C';
    ctx.strokeStyle = '#60A5FA';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#BAE6FD';
    ctx.lineWidth = 1.1;
    ctx.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      const a = (Math.PI / 3) * k;
      const dx = Math.cos(a) * r * 0.58;
      const dy = Math.sin(a) * r * 0.58;
      ctx.beginPath();
      ctx.moveTo(cx - dx, cy - dy);
      ctx.lineTo(cx + dx, cy + dy);
      ctx.stroke();
    }
    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
  } else if (defId === 'plasma_mine') {
    // Small round floor hatch + pulsing orange core dot
    ctx.fillStyle = flash ? '#FFFFFF' : '#1C1917';
    ctx.strokeStyle = '#9A3412';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    drawRadialBloom(ctx, cx, cy, r * 0.85, 'rgba(251,146,60,0.85)', 'rgba(249,115,22,0.15)', pulse);
    ctx.fillStyle = '#FB923C';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // grav_mine: flat disk with purple double concentric rings
    ctx.fillStyle = flash ? '#FFFFFF' : '#170E2B';
    ctx.strokeStyle = '#A855F7';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#E9D5FF';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.52, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

// ============================================================================
// 3. DISTINCTIVE 2.5D BUILDING SILHOUETTES (~85% CELL)
// ============================================================================

function drawCommandCenter(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  cx: number,
  cy: number,
  _u: number,
  level: number,
  tier: 1 | 2 | 3,
  time: number,
  specId: 'a' | 'b' | undefined,
  flash: boolean
) {
  const s = Math.min(bw, bh);
  const evo5 = level >= 5;
  const evo10 = level >= 10;
  const evo15 = level >= 15;

  // Mini helipad marker in top-left wing (Lv 1+) & dual pad markings at Lv 10+
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = evo10 ? 'rgba(250, 204, 21, 0.55)' : 'rgba(45, 212, 191, 0.45)';
  ctx.lineWidth = 0.85;
  const padR = s * 0.11;
  ctx.beginPath();
  ctx.arc(bx + bw * 0.16, by + bh * 0.16, padR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = evo10 ? '#FDE047' : '#5EEAD4';
  ctx.fillRect(bx + bw * 0.16 - padR * 0.45, by + bh * 0.16 - padR * 0.48, padR * 0.22, padR * 0.96);
  ctx.fillRect(bx + bw * 0.16 + padR * 0.23, by + bh * 0.16 - padR * 0.48, padR * 0.22, padR * 0.96);
  ctx.fillRect(bx + bw * 0.16 - padR * 0.45, by + bh * 0.16 - padR * 0.11, padR * 0.9, padR * 0.22);

  // 4 diagonal armored docking bridges connecting outer citadel corners
  ctx.strokeStyle = evo10 ? '#94A3B8' : '#64748B';
  ctx.lineWidth = Math.max(2.6, s * (evo5 ? 0.095 : 0.08));
  ctx.lineCap = 'butt';
  for (const [dx, dy] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * s * 0.18, cy + dy * s * 0.18);
    ctx.lineTo(cx + dx * s * 0.45, cy + dy * s * 0.45);
    ctx.stroke();
  }
  ctx.strokeStyle = evo15 ? '#FDE047' : evo5 ? '#38BDF8' : '#2DD4BF';
  ctx.lineWidth = Math.max(1, s * 0.025);
  for (const [dx, dy] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * s * 0.22, cy + dy * s * 0.22);
    ctx.lineTo(cx + dx * s * 0.43, cy + dy * s * 0.43);
    ctx.stroke();
  }

  // Lv 5+ Heavy Bastion corner bastions
  if (evo5) {
    for (const [dx, dy] of [
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      const px = cx + dx * s * 0.37;
      const py = cy + dy * s * 0.37;
      ctx.fillStyle = evo10 ? '#334155' : '#1E293B';
      ctx.strokeStyle = evo15 ? '#FACC15' : '#38BDF8';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(px, py, s * 0.075, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Second elevated octagonal fortress tier
  ctx.fillStyle = makeSteelGradient(
    ctx,
    cx - s * 0.36,
    cy - s * 0.36,
    s * 0.72,
    s * 0.72,
    evo10 ? '#475569' : '#334155',
    '#1E293B',
    '#0F172A',
    flash
  );
  ctx.strokeStyle = flash
    ? '#FFFFFF'
    : specId === 'a'
      ? '#FB7185'
      : evo15
        ? '#FACC15'
        : evo10
          ? '#FDE047'
          : tier >= 2
            ? '#38BDF8'
            : '#2DD4BF';
  ctx.lineWidth = evo10 ? 2.0 : 1.5;
  drawPolygon(ctx, cx, cy, s * (evo5 ? 0.365 : 0.34), 8, Math.PI / 8);
  ctx.fill();
  ctx.stroke();

  // Slowly rotating radar ring & dish arm
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(time * (evo10 ? 0.9 : 0.65));
  ctx.strokeStyle = evo15 ? 'rgba(250, 204, 21, 0.9)' : 'rgba(250, 204, 21, 0.7)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([s * 0.14, s * 0.09]);
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.275, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // Rotating command antenna arm
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(s * 0.26, 0);
  ctx.stroke();
  ctx.fillStyle = evo15 ? '#FACC15' : '#38BDF8';
  ctx.beginPath();
  ctx.arc(s * 0.26, 0, s * 0.038, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Lv 15 radiant golden citadel crown ring
  if (evo15) {
    drawRadialBloom(ctx, cx, cy, s * 0.45, 'rgba(250,204,21,0.35)', 'rgba(45,212,191,0.1)', 0.9);
  }

  // Central gold-turquoise citadel dome
  const domeR = s * (evo10 ? 0.205 : 0.185);
  drawRadialBloom(ctx, cx, cy, s * 0.32, 'rgba(94,234,212,0.55)', 'rgba(250,204,21,0.16)', 0.9);
  const dg = ctx.createRadialGradient(cx - domeR * 0.3, cy - domeR * 0.3, 1, cx, cy, domeR);
  dg.addColorStop(0, flash ? '#FFFFFF' : '#FEF08A');
  dg.addColorStop(0.5, evo15 ? '#F59E0B' : '#2DD4BF');
  dg.addColorStop(1, evo15 ? '#78350F' : '#0F766E');
  ctx.fillStyle = dg;
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(cx, cy, domeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawAlloyFactory(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  u: number,
  _tier: 1 | 2 | 3,
  time: number,
  flash: boolean
) {
  // Corrugated dark-steel factory roof (left/top main hall)
  const rx = bx + bw * 0.08;
  const ry = by + bh * 0.1;
  const rw = bw * 0.56;
  const rh = bh * 0.54;
  ctx.fillStyle = flash ? '#FFFFFF' : '#1E293B';
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 0.9;
  roundRectPath(ctx, rx, ry, rw, rh, 2.5);
  ctx.fill();
  ctx.stroke();

  // Crisp ribbed roof stripes
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
  ctx.lineWidth = 1;
  for (let i = 1; i <= 3; i++) {
    const sy = ry + (rh * i) / 4;
    ctx.beginPath();
    ctx.moveTo(rx + 2, sy);
    ctx.lineTo(rx + rw - 2, sy);
    ctx.stroke();
  }

  // Rotating ore drill rotor & conveyor deck along bottom
  const drillX = bx + bw * 0.25;
  const drillY = by + bh * 0.78;
  ctx.save();
  ctx.translate(drillX, drillY);
  ctx.rotate(time * 2.8);
  ctx.fillStyle = '#334155';
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 1;
  drawPolygon(ctx, 0, 0, u * 0.125, 6, 0);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Stacked metallic alloy ingots next to conveyor
  ctx.fillStyle = '#CBD5E1';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 0.6;
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(bx + bw * (0.43 + i * 0.08), by + bh * 0.73, bw * 0.065, bh * 0.13);
  }

  // Two bright glowing orange smelting furnaces / stacks on right side
  const furnaceR = u * 0.135;
  const fx = bx + bw * 0.76;
  const pulse = 0.8 + Math.sin(time * 5) * 0.2;
  for (const fy of [by + bh * 0.3, by + bh * 0.68]) {
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(fx, fy, furnaceR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    drawRadialBloom(ctx, fx, fy, furnaceR * 1.4, 'rgba(254,240,138,0.9)', 'rgba(249,115,22,0.35)', pulse);
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.arc(fx, fy, furnaceR * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(fx, fy, furnaceR * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawEnergyReactor(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  u: number,
  _tier: 1 | 2 | 3,
  time: number,
  flash: boolean
) {
  const outerR = u * 0.4;
  ctx.fillStyle = 'rgba(2, 6, 23, 0.65)';
  ctx.beginPath();
  ctx.arc(cx + u * 0.05, cy + u * 0.08, outerR, 0, Math.PI * 2);
  ctx.fill();

  const bg = ctx.createRadialGradient(cx - outerR * 0.3, cy - outerR * 0.3, 1, cx, cy, outerR);
  bg.addColorStop(0, flash ? '#FFFFFF' : '#E2E8F0');
  bg.addColorStop(0.65, flash ? '#FFFFFF' : '#94A3B8');
  bg.addColorStop(1, '#334155');
  ctx.fillStyle = bg;
  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 4 copper induction transformer coils around perimeter
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI / 2) * i + Math.PI / 4;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * outerR * 0.84, cy + Math.sin(a) * outerR * 0.84);
    ctx.rotate(a);
    ctx.fillStyle = '#D97706';
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 0.7;
    roundRectPath(ctx, -u * 0.065, -u * 0.09, u * 0.13, u * 0.18, 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = '#090F1E';
  ctx.beginPath();
  ctx.arc(cx, cy, outerR * 0.64, 0, Math.PI * 2);
  ctx.fill();

  const pulse = 0.8 + Math.sin(time * 6) * 0.2;
  drawRadialBloom(ctx, cx, cy, outerR * 0.78, 'rgba(103,232,249,0.75)', 'rgba(34,211,238,0.2)', pulse);
  ctx.strokeStyle = '#22D3EE';
  ctx.lineWidth = Math.max(2.2, u * 0.095);
  ctx.beginPath();
  ctx.arc(cx, cy, outerR * 0.42, 0, Math.PI * 2);
  ctx.stroke();

  // Rotating high-energy plasma arc inside tokamak ring
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(time * 3.8);
  ctx.strokeStyle = '#ECFEFF';
  ctx.lineWidth = Math.max(1.2, u * 0.042);
  ctx.setLineDash([outerR * 0.35, outerR * 0.25]);
  ctx.beginPath();
  ctx.arc(0, 0, outerR * 0.42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawPlasmaSynthesizer(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  _cx: number,
  _cy: number,
  u: number,
  _tier: 1 | 2 | 3,
  time: number,
  flash: boolean
) {
  // Copper collector manifold pipes linking flasks
  ctx.strokeStyle = '#B45309';
  ctx.lineWidth = Math.max(1.4, u * 0.045);
  ctx.beginPath();
  ctx.moveTo(bx + bw * 0.14, by + bh * 0.24);
  ctx.lineTo(bx + bw * 0.86, by + bh * 0.24);
  ctx.moveTo(bx + bw * 0.14, by + bh * 0.76);
  ctx.lineTo(bx + bw * 0.86, by + bh * 0.76);
  ctx.stroke();

  const flaskW = bw * 0.21;
  const flaskH = bh * 0.68;
  const topY = by + (bh - flaskH) / 2;

  for (let i = 0; i < 3; i++) {
    const fx = bx + bw * (0.14 + i * 0.255);
    const wave = 0.72 + Math.sin(time * 5 + i * 1.4) * 0.22;

    ctx.fillStyle = '#475569';
    ctx.fillRect(fx - 0.5, topY - 1.5, flaskW + 1, 2.5);
    ctx.fillRect(fx - 0.5, topY + flaskH - 1, flaskW + 1, 2.5);

    ctx.fillStyle = '#1E1B4B';
    roundRectPath(ctx, fx, topY, flaskW, flaskH, flaskW * 0.4);
    ctx.fill();

    const fillH = flaskH * (0.65 + wave * 0.25);
    ctx.fillStyle = flash ? '#FFFFFF' : '#A855F7';
    roundRectPath(ctx, fx + 1, topY + flaskH - fillH, flaskW - 2, fillH - 1, flaskW * 0.3);
    ctx.fill();

    ctx.fillStyle = '#F3E8FF';
    ctx.fillRect(fx + flaskW * 0.24, topY + 2, Math.max(1, u * 0.03), flaskH - 4);
  }
}

function drawNanoIncubator(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  u: number,
  _tier: 1 | 2 | 3,
  time: number,
  flash: boolean
) {
  const domeR = u * 0.32;
  const pulse = 0.78 + Math.sin(time * 4) * 0.2;

  drawRadialBloom(ctx, cx, cy, domeR * 1.35, 'rgba(52,211,153,0.45)', 'rgba(16,185,129,0.12)', pulse);
  ctx.fillStyle = flash ? '#FFFFFF' : 'rgba(6, 78, 59, 0.85)';
  ctx.strokeStyle = '#34D399';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, domeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const arm = domeR * 0.54;
  const thick = Math.max(2.2, domeR * 0.28);
  ctx.fillStyle = '#6EE7B7';
  ctx.fillRect(cx - arm, cy - thick / 2, arm * 2, thick);
  ctx.fillRect(cx - thick / 2, cy - arm, thick, arm * 2);

  // Orbiting nanite swarm dots inside dome
  for (let i = 0; i < 3; i++) {
    const a = time * 2.5 + (i * Math.PI * 2) / 3;
    const nx = cx + Math.cos(a) * domeR * 0.62;
    const ny = cy + Math.sin(a) * domeR * 0.62;
    ctx.fillStyle = '#A7F3D0';
    ctx.beginPath();
    ctx.arc(nx, ny, Math.max(1.2, u * 0.034), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(236, 253, 245, 0.75)';
  ctx.lineWidth = 1.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, domeR * 0.76, -Math.PI * 0.85, -Math.PI * 0.42);
  ctx.stroke();
}

function drawAlloyStorage(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  u: number,
  fillRatio: number,
  _time: number,
  flash: boolean
) {
  const ratio = Math.max(0, Math.min(1, fillRatio));
  const bayX = bx + bw * 0.1;
  const bayY = by + bh * 0.14;
  const bayW = bw * 0.8;
  const bayH = bh * 0.72;

  // Recessed armored cargo bay
  ctx.fillStyle = '#090F1D';
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 1;
  roundRectPath(ctx, bayX, bayY, bayW, bayH, 2.5);
  ctx.fill();
  ctx.stroke();

  // Visual ingot pallets inside bay proportional to fillRatio (0..6 stacks)
  const stacks = ratio <= 0.04 ? 0 : Math.max(1, Math.min(6, Math.round(ratio * 6)));
  const cols = 3;
  const rows = 2;
  const pW = (bayW * 0.76) / cols;
  const pH = (bayH * 0.7) / rows;
  for (let i = 0; i < 6; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const px = bayX + bayW * 0.1 + col * (pW + bayW * 0.03);
    const py = bayY + bayH * 0.14 + row * (pH + bayH * 0.06);
    if (i < stacks) {
      ctx.fillStyle = flash ? '#FFFFFF' : '#F59E0B';
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 0.8;
      roundRectPath(ctx, px, py, pW, pH, 1.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FEF3C7';
      ctx.fillRect(px + 1.5, py + 1.5, pW - 3, Math.max(1.5, pH * 0.25));
    } else {
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.35)';
      ctx.lineWidth = 0.6;
      ctx.strokeRect(px, py, pW, pH);
    }
  }

  // Overhead gantry crane beam across top
  ctx.fillStyle = '#475569';
  ctx.fillRect(bx + bw * 0.08, by + bh * 0.44, bw * 0.84, Math.max(2, u * 0.075));
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(bx + bw * 0.14, by + bh * 0.45, bw * 0.12, Math.max(1.5, u * 0.055));
}

function drawPlasmaStorage(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  u: number,
  fillRatio: number,
  time: number,
  flash: boolean
) {
  const ratio = Math.max(0.06, Math.min(1, fillRatio));
  const pulse = 0.8 + Math.sin(time * 4.5) * 0.15;
  const tankW = bw * 0.76;
  const tankH = bh * 0.3;

  for (let i = 0; i < 2; i++) {
    const tx = bx + bw * 0.12;
    const ty = by + bh * (i === 0 ? 0.14 : 0.56);
    // Outer cryo tank cradle
    ctx.fillStyle = '#0B172A';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.1;
    roundRectPath(ctx, tx, ty, tankW, tankH, tankH * 0.45);
    ctx.fill();
    ctx.stroke();

    // Glowing plasma liquid bar proportional to fillRatio
    const innerW = (tankW - 4) * ratio;
    ctx.fillStyle = flash ? '#FFFFFF' : `rgba(56, 189, 248, ${pulse})`;
    roundRectPath(ctx, tx + 2, ty + 2, Math.max(3, innerW), tankH - 4, tankH * 0.35);
    ctx.fill();

    // Glass specular highlight
    ctx.fillStyle = 'rgba(224, 242, 254, 0.55)';
    ctx.fillRect(tx + 4, ty + 3, Math.max(2, tankW - 8), Math.max(1, u * 0.025));

    // Metallic pressure end-caps
    ctx.fillStyle = '#64748B';
    ctx.fillRect(tx - 1, ty + 2, Math.max(2, u * 0.06), tankH - 4);
    ctx.fillRect(tx + tankW - Math.max(2, u * 0.05), ty + 2, Math.max(2, u * 0.06), tankH - 4);
  }
}

function drawNaniteBunker(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  cx: number,
  cy: number,
  u: number,
  fillRatio: number,
  time: number,
  flash: boolean
) {
  const ratio = Math.max(0, Math.min(1, fillRatio));
  const litPods = ratio <= 0.05 ? 0 : ratio >= 0.72 ? 3 : ratio >= 0.38 ? 2 : 1;
  const pulse = 0.75 + Math.sin(time * 4) * 0.2;

  // Sealed triangular/bunker cryo chamber deck
  ctx.fillStyle = '#06201B';
  ctx.strokeStyle = '#10B981';
  ctx.lineWidth = 1.1;
  roundRectPath(ctx, bx + bw * 0.12, by + bh * 0.12, bw * 0.76, bh * 0.76, 4);
  ctx.fill();
  ctx.stroke();

  const podCoords = [
    [cx, cy - u * 0.16],
    [cx - u * 0.16, cy + u * 0.13],
    [cx + u * 0.16, cy + u * 0.13],
  ];
  const podR = u * 0.12;
  podCoords.forEach(([px, py], idx) => {
    const active = idx < litPods;
    ctx.fillStyle = flash ? '#FFFFFF' : active ? `rgba(52, 211, 153, ${pulse})` : '#0F172A';
    ctx.strokeStyle = active ? '#A7F3D0' : '#334155';
    ctx.lineWidth = 1.1;
    drawPolygon(ctx, px, py, podR, 6, Math.PI / 6);
    ctx.fill();
    ctx.stroke();
  });
}

function drawSynthesisLab(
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
  ctx.fillStyle = flash ? '#FFFFFF' : '#1E293B';
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(bx + bw * 0.16, by + bh * 0.12);
  ctx.lineTo(bx + bw * 0.84, by + bh * 0.12);
  ctx.lineTo(bx + bw * 0.92, by + bh * 0.5);
  ctx.lineTo(bx + bw * 0.84, by + bh * 0.88);
  ctx.lineTo(bx + bw * 0.16, by + bh * 0.88);
  ctx.lineTo(bx + bw * 0.08, by + bh * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const domeR = u * 0.25;
  drawRadialBloom(ctx, cx, cy, domeR * 1.45, 'rgba(56,189,248,0.6)', 'rgba(99,102,241,0.16)', 0.9);
  ctx.fillStyle = 'rgba(14, 165, 233, 0.24)';
  ctx.strokeStyle = '#7DD3FC';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(cx, cy, domeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rotating holographic helix ring
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(time * 2.1);
  ctx.strokeStyle = 'rgba(192, 132, 252, 0.85)';
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.ellipse(0, 0, domeR * 0.72, domeR * 0.34, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const hoverY = cy + Math.sin(time * 4) * (u * 0.035);
  const dr = u * 0.135;
  ctx.fillStyle = '#E0F2FE';
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(cx, hoverY - dr * 1.25);
  ctx.lineTo(cx + dr * 0.85, hoverY);
  ctx.lineTo(cx, hoverY + dr * 1.25);
  ctx.lineTo(cx - dr * 0.85, hoverY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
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
  time: number,
  flash: boolean
) {
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(bx + bw * 0.1, by + bh * 0.12, bw * 0.8, bh * 0.76);

  const stripeH = Math.max(2.2, bh * 0.1);
  for (const sy of [by + bh * 0.12, by + bh * 0.88 - stripeH]) {
    ctx.fillStyle = '#111827';
    ctx.fillRect(bx + bw * 0.1, sy, bw * 0.8, stripeH);
    ctx.fillStyle = '#FACC15';
    const segW = (bw * 0.8) / 6;
    for (let i = 0; i < 6; i += 2) {
      ctx.fillRect(bx + bw * 0.1 + i * segW, sy, segW, stripeH);
    }
  }

  const dy = cy + Math.sin(time * 2.5) * 0.6;
  ctx.fillStyle = flash ? '#FFFFFF' : '#CBD5E1';
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(cx, dy - u * 0.19);
  ctx.lineTo(cx + u * 0.18, dy + u * 0.12);
  ctx.lineTo(cx + u * 0.05, dy + u * 0.07);
  ctx.lineTo(cx, dy + u * 0.16);
  ctx.lineTo(cx - u * 0.05, dy + u * 0.07);
  ctx.lineTo(cx - u * 0.18, dy + u * 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawRepairDock(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  cx: number,
  cy: number,
  u: number,
  time: number,
  flash: boolean
) {
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = '#10B981';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, u * 0.31, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const arm = u * 0.17;
  const thick = Math.max(2, u * 0.085);
  ctx.fillStyle = 'rgba(52, 211, 153, 0.85)';
  ctx.fillRect(cx - arm, cy - thick / 2, arm * 2, thick);
  ctx.fillRect(cx - thick / 2, cy - arm, thick, arm * 2);

  const dx = bx + bw * 0.74;
  const dy = by + bh * 0.28 + Math.sin(time * 4) * 1.1;
  ctx.fillStyle = flash ? '#FFFFFF' : '#E2E8F0';
  ctx.strokeStyle = '#34D399';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(dx, dy, u * 0.085, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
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
  time: number,
  flash: boolean
) {
  const pulse = 0.75 + Math.sin(time * 5.5) * 0.22;
  drawRadialBloom(ctx, cx, cy, u * 0.4, 'rgba(251,146,60,0.88)', 'rgba(239,68,68,0.22)', pulse);

  // Retracted armored forge roof shutters on top & bottom edges
  ctx.fillStyle = '#334155';
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 0.8;
  ctx.fillRect(bx + bw * 0.12, by + bh * 0.09, bw * 0.76, bh * 0.14);
  ctx.fillRect(bx + bw * 0.12, by + bh * 0.77, bw * 0.76, bh * 0.14);

  // Industrial vents on sides
  ctx.fillStyle = '#7F1D1D';
  ctx.fillRect(bx + bw * 0.1, cy - bh * 0.24, bw * 0.11, bh * 0.48);
  ctx.fillRect(bx + bw * 0.79, cy - bh * 0.24, bw * 0.11, bh * 0.48);

  // Moving robotic assembly arms
  const armReach = Math.sin(time * 3.2) * u * 0.04;
  ctx.strokeStyle = '#FDBA74';
  ctx.lineWidth = Math.max(1.5, u * 0.05);
  ctx.beginPath();
  ctx.moveTo(bx + bw * 0.22, cy - u * 0.16);
  ctx.lineTo(cx - u * 0.08 + armReach, cy - u * 0.06);
  ctx.moveTo(bx + bw * 0.78, cy + u * 0.16);
  ctx.lineTo(cx + u * 0.08 - armReach, cy + u * 0.06);
  ctx.stroke();

  // Crisp anvil silhouette in center
  ctx.fillStyle = flash ? '#FFFFFF' : '#CBD5E1';
  ctx.strokeStyle = '#F97316';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - u * 0.22, cy - u * 0.07);
  ctx.lineTo(cx + u * 0.24, cy - u * 0.07);
  ctx.lineTo(cx + u * 0.14, cy + u * 0.04);
  ctx.lineTo(cx + u * 0.17, cy + u * 0.16);
  ctx.lineTo(cx - u * 0.17, cy + u * 0.16);
  ctx.lineTo(cx - u * 0.12, cy + u * 0.04);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy - u * 0.16, u * 0.075, 0, Math.PI * 2);
  ctx.stroke();
}

function drawRadarArray(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  u: number,
  tier: 1 | 2 | 3,
  time: number,
  flash: boolean
) {
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, u * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(time * (1.2 + tier * 0.25));

  ctx.fillStyle = 'rgba(56, 189, 248, 0.2)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, u * 0.36, -0.45, 0.45);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = flash ? '#FFFFFF' : '#F8FAFC';
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(-u * 0.04, 0, u * 0.23, -Math.PI * 0.62, Math.PI * 0.62, true);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-u * 0.06, 0);
  ctx.lineTo(u * 0.2, 0);
  ctx.stroke();
  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.arc(u * 0.21, 0, u * 0.055, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawEarlyWarningRadar(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  cx: number,
  cy: number,
  u: number,
  time: number,
  flash: boolean
) {
  // Concentric tactical scan rings
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.28)';
  ctx.lineWidth = 0.9;
  for (const rr of [0.22, 0.34]) {
    ctx.beginPath();
    ctx.arc(cx, cy, u * rr, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Sweeping emerald radar cone
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(time * 2.1);
  ctx.fillStyle = 'rgba(16, 185, 129, 0.26)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, u * 0.37, -0.5, 0.5);
  ctx.closePath();
  ctx.fill();

  // Wide phased-array rotating bar dish
  ctx.fillStyle = flash ? '#FFFFFF' : '#E2E8F0';
  ctx.strokeStyle = '#34D399';
  ctx.lineWidth = 1.1;
  roundRectPath(ctx, -u * 0.07, -u * 0.25, u * 0.14, u * 0.5, 3);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Corner warning beacon dots
  const blink = 0.5 + Math.sin(time * 7) * 0.45;
  ctx.fillStyle = `rgba(52, 211, 153, ${blink})`;
  ctx.beginPath();
  ctx.arc(bx + bw * 0.18, by + bh * 0.18, u * 0.04, 0, Math.PI * 2);
  ctx.arc(bx + bw * 0.82, by + bh * 0.82, u * 0.04, 0, Math.PI * 2);
  ctx.fill();
}

function drawEnergyStorage(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  _u: number,
  time: number,
  flash: boolean
) {
  // 4 clean battery cells with glowing teal-green charge bars
  const cellW = bw * 0.35;
  const cellH = bh * 0.34;
  const pulse = 0.78 + Math.sin(time * 4) * 0.2;
  const positions = [
    [bx + bw * 0.11, by + bh * 0.12],
    [bx + bw * 0.54, by + bh * 0.12],
    [bx + bw * 0.11, by + bh * 0.54],
    [bx + bw * 0.54, by + bh * 0.54],
  ];
  for (const [px, py] of positions) {
    ctx.fillStyle = flash ? '#FFFFFF' : '#1E293B';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 0.9;
    roundRectPath(ctx, px, py, cellW, cellH, 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = `rgba(45, 212, 191, ${pulse})`;
    ctx.fillRect(px + 2, py + cellH * 0.28, cellW - 4, cellH * 0.44);
  }
}

function drawOrbitalLift(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  cx: number,
  cy: number,
  u: number,
  time: number,
  flash: boolean
) {
  // 4 corner structural pylons
  const p = u * 0.16;
  ctx.fillStyle = '#475569';
  for (const [px, py] of [
    [bx + 3, by + 3],
    [bx + bw - p - 3, by + 3],
    [bx + 3, by + bh - p - 3],
    [bx + bw - p - 3, by + bh - p - 3],
  ]) {
    ctx.fillRect(px, py, p, p);
  }

  // Deep central light shaft
  const shaft = Math.min(bw, bh) * 0.44;
  ctx.fillStyle = '#020617';
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 1.6;
  ctx.fillRect(cx - shaft / 2, cy - shaft / 2, shaft, shaft);
  ctx.strokeRect(cx - shaft / 2, cy - shaft / 2, shaft, shaft);

  const pulse = 0.75 + Math.sin(time * 5) * 0.22;
  drawRadialBloom(ctx, cx, cy, shaft * 0.75, 'rgba(224,242,254,0.95)', 'rgba(56,189,248,0.25)', pulse);
  if (flash) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(cx - shaft / 3, cy - shaft / 3, (shaft * 2) / 3, (shaft * 2) / 3);
  }
}

// ============================================================================
// 4. HIGH-CONTRAST DEFENSIVE WEAPON TOWERS (INSTANT WEAPON READABILITY)
// ============================================================================

function drawPulseTurret(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  u: number,
  tier: 1 | 2 | 3,
  aimAngle: number,
  flash: boolean,
  muzzleFlash = 0
) {
  const baseR = u * 0.43;
  // Drop shadow
  ctx.fillStyle = 'rgba(2, 6, 23, 0.7)';
  drawPolygon(ctx, cx + u * 0.045, cy + u * 0.07, baseR, 8, Math.PI / 8);
  ctx.fill();

  // Heavy octagonal 2x2 armored pedestal
  ctx.fillStyle = flash ? '#FFFFFF' : '#162033';
  ctx.strokeStyle = tier === 3 ? '#38BDF8' : '#22D3EE';
  ctx.lineWidth = 1.6;
  drawPolygon(ctx, cx, cy, baseR, 8, Math.PI / 8);
  ctx.fill();
  ctx.stroke();

  // 4 bolted corner stabilizer legs
  ctx.fillStyle = '#475569';
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI / 2) * i + Math.PI / 4;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * baseR * 0.82, cy + Math.sin(a) * baseR * 0.82, u * 0.055, 0, Math.PI * 2);
    ctx.fill();
  }

  // Inner armored ring
  ctx.fillStyle = '#0B1220';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, baseR * 0.68, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rotating heavy twin-barrel turret housing
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(aimAngle);
  const recoil = muzzleFlash > 0 ? Math.min(1, muzzleFlash * 6) * u * 0.075 : 0;

  const bLen = u * 0.49;
  const bThick = Math.max(2.6, u * 0.095);
  const bGap = u * 0.085;
  ctx.fillStyle = '#E2E8F0';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 0.85;
  ctx.fillRect(-recoil, -bGap - bThick, bLen, bThick);
  ctx.strokeRect(-recoil, -bGap - bThick, bLen, bThick);
  ctx.fillRect(-recoil, bGap, bLen, bThick);
  ctx.strokeRect(-recoil, bGap, bLen, bThick);

  // Cooling jackets & bright glowing barrel tips
  ctx.fillStyle = '#64748B';
  ctx.fillRect(u * 0.14 - recoil, -bGap - bThick - 0.6, u * 0.15, bThick + 1.2);
  ctx.fillRect(u * 0.14 - recoil, bGap - 0.6, u * 0.15, bThick + 1.2);
  ctx.fillStyle = '#FB7185';
  ctx.fillRect(bLen - u * 0.09 - recoil, -bGap - bThick, u * 0.09, bThick);
  ctx.fillRect(bLen - u * 0.09 - recoil, bGap, u * 0.09, bThick);

  if (muzzleFlash > 0.01) {
    const mf = Math.min(1, muzzleFlash * 7);
    drawRadialBloom(ctx, bLen + u * 0.04, 0, u * 0.34, 'rgba(254,249,195,0.95)', 'rgba(251,113,133,0.55)', mf);
  }

  // Armored turret breech block
  ctx.fillStyle = flash ? '#FFFFFF' : '#334155';
  ctx.strokeStyle = '#FDA4AF';
  ctx.lineWidth = 1.2;
  roundRectPath(ctx, -u * 0.21, -u * 0.19, u * 0.36, u * 0.38, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#22D3EE';
  ctx.beginPath();
  ctx.arc(-u * 0.04, 0, u * 0.065, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlasmaMortar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  u: number,
  _tier: 1 | 2 | 3,
  aimAngle: number,
  time: number,
  flash: boolean,
  muzzleFlash = 0
) {
  const baseR = u * 0.44;
  // Drop shadow
  ctx.fillStyle = 'rgba(2, 6, 23, 0.7)';
  drawPolygon(ctx, cx + u * 0.05, cy + u * 0.08, baseR, 8, Math.PI / 8);
  ctx.fill();

  // Massive Octagonal 2x2 dark-steel foundation
  ctx.fillStyle = flash ? '#FFFFFF' : '#1E293B';
  ctx.strokeStyle = '#F97316';
  ctx.lineWidth = 1.7;
  drawPolygon(ctx, cx, cy, baseR, 8, Math.PI / 8);
  ctx.fill();
  ctx.stroke();

  // Heavy hydraulic support ring
  ctx.strokeStyle = 'rgba(251, 146, 60, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, baseR * 0.72, 0, Math.PI * 2);
  ctx.stroke();

  // Thick heavy siege cannon barrel with glowing orange plasma bore
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(aimAngle);
  const recoil = muzzleFlash > 0 ? Math.min(1, muzzleFlash * 5) * u * 0.09 : 0;

  ctx.fillStyle = '#334155';
  ctx.strokeStyle = '#FDBA74';
  ctx.lineWidth = 1.25;
  roundRectPath(ctx, -u * 0.16 - recoil, -u * 0.17, u * 0.50, u * 0.34, 4);
  ctx.fill();
  ctx.stroke();

  // Armor barrel collar
  ctx.fillStyle = '#64748B';
  ctx.fillRect(u * 0.08 - recoil, -u * 0.19, u * 0.11, u * 0.38);

  // Glowing orange plasma bore inside muzzle & breech
  const pulse = 0.78 + Math.sin(time * 6) * 0.2;
  ctx.fillStyle = `rgba(251, 146, 60, ${pulse})`;
  ctx.beginPath();
  ctx.ellipse(u * 0.32 - recoil, 0, u * 0.065, u * 0.115, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.arc(-u * 0.02 - recoil, 0, u * 0.105, 0, Math.PI * 2);
  ctx.fill();

  if (muzzleFlash > 0.01) {
    drawRadialBloom(ctx, u * 0.39, 0, u * 0.4, 'rgba(254,249,195,0.95)', 'rgba(249,115,22,0.6)', Math.min(1, muzzleFlash * 5.5));
  }
  ctx.restore();
}

function drawLaserOrCryoTower(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  u: number,
  _tier: 1 | 2 | 3,
  aimAngle: number,
  time: number,
  _specId: 'a' | 'b' | undefined,
  flash: boolean,
  muzzleFlash = 0
) {
  // Heavy 2x2 hexagonal dark-steel prism base
  ctx.fillStyle = flash ? '#FFFFFF' : '#0B243D';
  ctx.strokeStyle = '#E879F9';
  ctx.lineWidth = 1.6;
  drawPolygon(ctx, cx, cy, u * 0.37, 6, 0);
  ctx.fill();
  ctx.stroke();

  // Rotating crystalline energy capacitor ring
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-time * 0.9);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([u * 0.14, u * 0.09]);
  ctx.beginPath();
  ctx.arc(0, 0, u * 0.29, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Rotating crystalline laser emitter
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(aimAngle);
  ctx.fillStyle = '#0EA5E9';
  ctx.strokeStyle = '#F5D0FE';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(u * 0.46, 0);
  ctx.lineTo(u * 0.06, -u * 0.13);
  ctx.lineTo(-u * 0.17, 0);
  ctx.lineTo(u * 0.06, u * 0.13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const pulse = 0.8 + Math.sin(time * 8) * 0.2;
  ctx.fillStyle = muzzleFlash > 0.01 ? '#FFFFFF' : `rgba(240,249,255,${pulse})`;
  ctx.beginPath();
  ctx.arc(u * 0.41, 0, u * (muzzleFlash > 0.01 ? 0.11 : 0.072), 0, Math.PI * 2);
  ctx.fill();
  if (muzzleFlash > 0.01) {
    drawRadialBloom(ctx, u * 0.42, 0, u * 0.34, 'rgba(255,255,255,0.95)', 'rgba(232,121,249,0.58)', Math.min(1, muzzleFlash * 6));
  }
  ctx.restore();

  drawRadialBloom(ctx, cx, cy, u * 0.25, 'rgba(245,208,254,0.9)', 'rgba(56,189,248,0.28)', 0.92);
}

function drawCryoTower(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  u: number,
  time: number,
  flash: boolean,
  muzzleFlash = 0
) {
  const baseR = u * 0.41;
  ctx.fillStyle = 'rgba(2, 6, 23, 0.65)';
  drawPolygon(ctx, cx + u * 0.04, cy + u * 0.07, baseR, 8, Math.PI / 8);
  ctx.fill();

  ctx.fillStyle = flash ? '#FFFFFF' : '#0B192C';
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 1.5;
  drawPolygon(ctx, cx, cy, baseR, 8, Math.PI / 8);
  ctx.fill();
  ctx.stroke();

  // Rotating cryo radiator fins
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-time * 1.1);
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)';
  ctx.lineWidth = 1.3;
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI / 2) * i;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * u * 0.14, Math.sin(a) * u * 0.14);
    ctx.lineTo(Math.cos(a) * u * 0.34, Math.sin(a) * u * 0.34);
    ctx.stroke();
  }
  ctx.restore();

  if (muzzleFlash > 0.01) {
    drawRadialBloom(ctx, cx, cy, u * 0.48, 'rgba(224,242,254,0.9)', 'rgba(56,189,248,0.4)', Math.min(1, muzzleFlash * 5));
  }

  // Sharp blue cryo spire crystal
  ctx.fillStyle = flash ? '#FFFFFF' : '#7DD3FC';
  ctx.strokeStyle = '#E0F2FE';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(cx, cy - u * 0.28);
  ctx.lineTo(cx + u * 0.18, cy);
  ctx.lineTo(cx, cy + u * 0.26);
  ctx.lineTo(cx - u * 0.18, cy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  for (let i = 0; i < 3; i++) {
    const a = time * 2.6 + (i * Math.PI * 2) / 3;
    const sx = cx + Math.cos(a) * u * 0.31;
    const sy = cy + Math.sin(a) * u * 0.31;
    ctx.fillStyle = '#BAE6FD';
    ctx.beginPath();
    ctx.arc(sx, sy, u * 0.055, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTeslaCoil(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  u: number,
  time: number,
  flash: boolean,
  muzzleFlash = 0
) {
  const baseR = u * 0.4;
  ctx.fillStyle = 'rgba(2, 6, 23, 0.65)';
  ctx.beginPath();
  ctx.arc(cx + u * 0.04, cy + u * 0.07, baseR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = flash ? '#FFFFFF' : '#162032';
  ctx.strokeStyle = '#22D3EE';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  for (const r of [0.32, 0.22, 0.13]) {
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(cx, cy, u * r, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (muzzleFlash > 0.01) {
    drawRadialBloom(ctx, cx, cy, u * 0.45, 'rgba(224,242,254,0.95)', 'rgba(34,211,238,0.45)', Math.min(1, muzzleFlash * 6));
  }

  // Steel discharge terminal sphere
  ctx.fillStyle = flash ? '#FFFFFF' : '#E0F2FE';
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, u * 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Animated crackling arcs
  for (let b = 0; b < 2; b++) {
    const a = time * 6.5 + b * Math.PI;
    ctx.strokeStyle = b === 0 ? '#38BDF8' : '#A5F3FC';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * u * 0.17, cy + Math.sin(a) * u * 0.17);
    ctx.lineTo(cx + Math.cos(a + 0.45) * u * 0.34, cy + Math.sin(a + 0.45) * u * 0.34);
    ctx.stroke();
  }
}

function drawRailTower(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  u: number,
  aimAngle: number,
  time: number,
  flash: boolean,
  muzzleFlash = 0
) {
  const baseR = u * 0.43;
  ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
  drawPolygon(ctx, cx + u * 0.045, cy + u * 0.075, baseR, 8, Math.PI / 8);
  ctx.fill();

  ctx.fillStyle = flash ? '#FFFFFF' : '#131D31';
  ctx.strokeStyle = '#60A5FA';
  ctx.lineWidth = 1.5;
  drawPolygon(ctx, cx, cy, baseR, 8, Math.PI / 8);
  ctx.fill();
  ctx.stroke();

  // Rotating long dual-railgun assembly
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(aimAngle);
  const recoil = muzzleFlash > 0 ? Math.min(1, muzzleFlash * 6) * u * 0.08 : 0;

  // Rear counterweight breech
  ctx.fillStyle = '#1E293B';
  ctx.strokeStyle = '#93C5FD';
  ctx.lineWidth = 1.1;
  roundRectPath(ctx, -u * 0.25 - recoil, -u * 0.18, u * 0.36, u * 0.36, 3.5);
  ctx.fill();
  ctx.stroke();

  // Long twin electromagnetic accelerator rails
  const rLen = u * 0.54;
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(-recoil, -u * 0.115, rLen, u * 0.07);
  ctx.fillRect(-recoil, u * 0.045, rLen, u * 0.07);

  // Glowing blue magnetic coils along channel
  const chargePulse = 0.7 + Math.sin(time * 7) * 0.25;
  ctx.fillStyle = `rgba(96, 165, 250, ${chargePulse})`;
  for (let c = 0; c < 3; c++) {
    ctx.fillRect(u * (0.1 + c * 0.14) - recoil, -u * 0.04, u * 0.07, u * 0.08);
  }

  if (muzzleFlash > 0.01) {
    drawRadialBloom(ctx, rLen + u * 0.04, 0, u * 0.38, 'rgba(239,246,255,0.95)', 'rgba(59,130,246,0.65)', Math.min(1, muzzleFlash * 7));
  }
  ctx.restore();
}

function drawFlameBunker(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  cx: number,
  cy: number,
  u: number,
  aimAngle: number,
  time: number,
  flash: boolean,
  muzzleFlash = 0
) {
  // Dual fuel canisters flanking bunker top/bottom
  ctx.fillStyle = '#7C2D12';
  ctx.strokeStyle = '#FB923C';
  ctx.lineWidth = 1;
  roundRectPath(ctx, bx + bw * 0.12, by + bh * 0.14, bw * 0.22, bh * 0.26, 3);
  ctx.fill();
  ctx.stroke();
  roundRectPath(ctx, bx + bw * 0.12, by + bh * 0.6, bw * 0.22, bh * 0.26, 3);
  ctx.fill();
  ctx.stroke();

  // Low heavy reinforced bunker dome
  ctx.fillStyle = flash ? '#FFFFFF' : '#334155';
  ctx.strokeStyle = '#FB923C';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, u * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rotating wide flamethrower projector barrel
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(aimAngle);
  ctx.fillStyle = '#1E293B';
  ctx.strokeStyle = '#FDBA74';
  ctx.lineWidth = 1;
  roundRectPath(ctx, 0, -u * 0.095, u * 0.38, u * 0.19, 2.5);
  ctx.fill();
  ctx.stroke();

  // Flared igniter nozzle + pilot flame
  ctx.fillStyle = '#9A3412';
  ctx.fillRect(u * 0.32, -u * 0.13, u * 0.08, u * 0.26);
  const pilot = 0.75 + Math.sin(time * 12) * 0.2;
  ctx.fillStyle = `rgba(251, 146, 60, ${pilot})`;
  ctx.beginPath();
  ctx.arc(u * 0.43, 0, u * (muzzleFlash > 0.02 ? 0.13 : 0.06), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawInfernoEmitter(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  u: number,
  aimAngle: number,
  time: number,
  flash: boolean,
  muzzleFlash = 0
) {
  const baseR = u * 0.43;
  ctx.fillStyle = 'rgba(2, 6, 23, 0.7)';
  drawPolygon(ctx, cx + u * 0.04, cy + u * 0.07, baseR, 6, Math.PI / 6);
  ctx.fill();

  ctx.fillStyle = flash ? '#FFFFFF' : '#271315';
  ctx.strokeStyle = '#F97316';
  ctx.lineWidth = 1.6;
  drawPolygon(ctx, cx, cy, baseR, 6, Math.PI / 6);
  ctx.fill();
  ctx.stroke();

  // 4 angled heat-sink radiator fins
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI / 2) * i + Math.PI / 4;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = '#EA580C';
    ctx.fillRect(u * 0.18, -u * 0.04, u * 0.19, u * 0.08);
    ctx.restore();
  }

  // Aimed thermal focus lens turret
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(aimAngle);
  ctx.fillStyle = '#1E293B';
  ctx.strokeStyle = '#FDBA74';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(u * 0.4, 0);
  ctx.lineTo(u * 0.08, -u * 0.14);
  ctx.lineTo(-u * 0.14, -u * 0.1);
  ctx.lineTo(-u * 0.14, u * 0.1);
  ctx.lineTo(u * 0.08, u * 0.14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  const glow = 0.78 + Math.sin(time * 9) * 0.22;
  drawRadialBloom(ctx, cx, cy, u * (muzzleFlash > 0 ? 0.42 : 0.3), 'rgba(254,240,138,0.95)', 'rgba(239,68,68,0.45)', glow);
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.arc(cx, cy, u * 0.11, 0, Math.PI * 2);
  ctx.fill();
}

function drawOverclockTower(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  u: number,
  time: number,
  flash: boolean
) {
  const baseR = u * 0.39;
  ctx.fillStyle = 'rgba(2, 6, 23, 0.65)';
  ctx.beginPath();
  ctx.arc(cx + u * 0.04, cy + u * 0.07, baseR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = flash ? '#FFFFFF' : '#1E1B2E';
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Pulsing concentric frequency wave ring
  const wavePhase = (time * 0.85) % 1;
  ctx.strokeStyle = `rgba(250, 204, 21, ${(1 - wavePhase) * 0.75})`;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, u * (0.14 + wavePhase * 0.24), 0, Math.PI * 2);
  ctx.stroke();

  // 3 rotating harmonic beacon nodes
  for (let i = 0; i < 3; i++) {
    const a = time * 1.9 + (i * Math.PI * 2) / 3;
    const nx = cx + Math.cos(a) * u * 0.25;
    const ny = cy + Math.sin(a) * u * 0.25;
    ctx.fillStyle = '#22D3EE';
    ctx.beginPath();
    ctx.arc(nx, ny, u * 0.055, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glowing golden central spire cap
  drawRadialBloom(ctx, cx, cy, u * 0.24, 'rgba(254,240,138,0.9)', 'rgba(250,204,21,0.2)', 0.9);
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.arc(cx, cy, u * 0.11, 0, Math.PI * 2);
  ctx.fill();
}

function drawSeismicGenerator(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  cx: number,
  cy: number,
  u: number,
  time: number,
  flash: boolean
) {
  ctx.fillStyle = '#FACC15';
  const s = u * 0.16;
  ctx.fillRect(bx + 2, by + 2, s, 2.8);
  ctx.fillRect(bx + bw - s - 2, by + 2, s, 2.8);
  ctx.fillRect(bx + 2, by + bh - 4.8, s, 2.8);
  ctx.fillRect(bx + bw - s - 2, by + bh - 4.8, s, 2.8);

  const thump = 1 + Math.sin(time * 5) * 0.08;
  ctx.fillStyle = flash ? '#FFFFFF' : '#475569';
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, u * 0.25 * thump, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawInterceptorStation(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  u: number,
  aimAngle: number,
  _time: number,
  flash: boolean,
  muzzleFlash = 0
) {
  ctx.fillStyle = flash ? '#FFFFFF' : '#F1F5F9';
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(cx, cy, u * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(aimAngle);
  ctx.fillStyle = '#CBD5E1';
  ctx.fillRect(0, -u * 0.048, u * 0.38, u * 0.096);
  ctx.fillStyle = muzzleFlash > 0 ? '#FFFFFF' : '#34D399';
  ctx.beginPath();
  ctx.arc(u * 0.38, 0, u * 0.068, 0, Math.PI * 2);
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
  const baseR = u * 0.36;
  const pulse = 0.65 + Math.sin(time * 3.8) * 0.25;

  // Drop shadow
  ctx.fillStyle = 'rgba(2, 6, 23, 0.6)';
  ctx.beginPath();
  ctx.arc(cx + u * 0.05, cy + u * 0.08, baseR, 0, Math.PI * 2);
  ctx.fill();

  // Soft translucent cyan shield halo around platform
  drawRadialBloom(ctx, cx, cy, u * 0.44, 'rgba(186,230,253,0.75)', 'rgba(56,189,248,0.22)', pulse);

  // Round dark-steel emitter platform
  ctx.fillStyle = flash ? '#FFFFFF' : '#1E293B';
  ctx.strokeStyle = specId === 'a' ? '#FACC15' : '#38BDF8';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 3 perimeter shield emitter pylons
  for (let i = 0; i < 3; i++) {
    const a = time * (tier >= 2 ? 0.9 : 0.45) + (i * Math.PI * 2) / 3;
    ctx.fillStyle = '#E0F2FE';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * baseR * 0.72, cy + Math.sin(a) * baseR * 0.72, u * 0.068, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Central translucent shield orb
  ctx.fillStyle = flash ? '#FFFFFF' : '#7DD3FC';
  ctx.beginPath();
  ctx.arc(cx, cy, u * 0.13, 0, Math.PI * 2);
  ctx.fill();
}

// ============================================================================
// 5. HERO POST PLATFORMS (2x2) & CITADEL HERO SPRITES
// ============================================================================

function drawHeroPostPlatform(
  ctx: CanvasRenderingContext2D,
  defId: 'hero_post_titan' | 'hero_post_valkyrie' | 'hero_post_nova',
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
  const accent =
    defId === 'hero_post_titan'
      ? '#F59E0B'
      : defId === 'hero_post_valkyrie'
        ? '#E879F9'
        : '#34D399';
  const bloomInner =
    defId === 'hero_post_titan'
      ? 'rgba(251,191,36,0.55)'
      : defId === 'hero_post_valkyrie'
        ? 'rgba(232,121,249,0.55)'
        : 'rgba(52,211,153,0.55)';
  const pulse = 0.72 + Math.sin(time * 3.2) * 0.22;

  // Golden corner deployment beacons
  const cOff = u * 0.12;
  ctx.fillStyle = '#FACC15';
  for (const [px, py] of [
    [bx + cOff, by + cOff],
    [bx + bw - cOff, by + cOff],
    [bx + cOff, by + bh - cOff],
    [bx + bw - cOff, by + bh - cOff],
  ]) {
    ctx.beginPath();
    ctx.arc(px, py, Math.max(1.5, u * 0.036), 0, Math.PI * 2);
    ctx.fill();
  }

  // Central beacon pad
  drawRadialBloom(ctx, cx, cy, u * 0.36, bloomInner, 'rgba(15,23,42,0)', pulse);

  ctx.fillStyle = flash ? '#FFFFFF' : '#0B1325';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.5;
  drawPolygon(ctx, cx, cy, u * 0.27, 6, Math.PI / 6);
  ctx.fill();
  ctx.stroke();

  // Distinct crest emblem in center of Hero Post
  ctx.strokeStyle = '#FEF08A';
  ctx.fillStyle = accent;
  ctx.lineWidth = 1.25;
  if (defId === 'hero_post_titan') {
    // Vanguard Shield Crest
    ctx.beginPath();
    ctx.moveTo(cx, cy - u * 0.14);
    ctx.lineTo(cx + u * 0.12, cy - u * 0.06);
    ctx.lineTo(cx + u * 0.09, cy + u * 0.09);
    ctx.lineTo(cx, cy + u * 0.15);
    ctx.lineTo(cx - u * 0.09, cy + u * 0.09);
    ctx.lineTo(cx - u * 0.12, cy - u * 0.06);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (defId === 'hero_post_valkyrie') {
    // Sniper Winged Crosshair
    ctx.beginPath();
    ctx.arc(cx, cy, u * 0.11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - u * 0.16, cy);
    ctx.lineTo(cx + u * 0.16, cy);
    ctx.moveTo(cx, cy - u * 0.16);
    ctx.lineTo(cx, cy + u * 0.16);
    ctx.stroke();
  } else {
    // Nova Technomancer Bio-Cross
    const arm = u * 0.13;
    const th = u * 0.065;
    ctx.fillRect(cx - arm, cy - th / 2, arm * 2, th);
    ctx.fillRect(cx - th / 2, cy - arm, th, arm * 2);
  }
}

export interface CitadelHeroRenderOptions {
  kind: 'titan' | 'valkyrie' | 'nova';
  x: number;
  y: number;
  r: number;
  angle: number;
  time: number;
  hitFlash?: number;
  shieldHp?: number;
  selected?: boolean;
  novaAuraTimer?: number;
  muzzleFlash?: number;
  showBadge?: boolean;
}

export function drawCitadelHeroUnit(
  ctx: CanvasRenderingContext2D,
  opts: CitadelHeroRenderOptions
) {
  const {
    kind,
    x,
    y,
    r,
    angle,
    time,
    hitFlash = 0,
    shieldHp = 0,
    selected = false,
    novaAuraTimer = 0,
    muzzleFlash = 0,
    showBadge = true,
  } = opts;
  const flash = hitFlash > 0.02;

  ctx.save();

  // Nova healing aura (active skill)
  if (novaAuraTimer > 0) {
    const auraR = Math.max(54, r * 6);
    const pulse = 0.55 + Math.sin(time * 8) * 0.25;
    ctx.fillStyle = `rgba(52, 211, 153, ${0.12 * pulse})`;
    ctx.strokeStyle = `rgba(110, 231, 183, ${0.65 * pulse})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y, auraR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Golden animated selection ring when Hero is selected
  if (selected) {
    const selR = r + 6 + Math.sin(time * 6) * 1.2;
    ctx.save();
    ctx.strokeStyle = '#FACC15';
    ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, selR, 0, Math.PI * 2);
    ctx.fill();
    ctx.setLineDash([5, 3]);
    ctx.lineDashOffset = -time * 18;
    ctx.stroke();
    ctx.restore();
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(2, 6, 23, 0.62)';
  ctx.beginPath();
  ctx.ellipse(x, y + 3.2, r * 1.05, r * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();

  // Oriented 2.5D Exo-Soldier (+X is forward, -Y is left, +Y is right)
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  if (kind === 'titan') {
    // === TITAN: Heavy Vanguard Assault Mech ===
    // Heavy rear thruster reactor vents
    ctx.fillStyle = flash ? '#FFFFFF' : '#1E293B';
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 1.2;
    roundRectPath(ctx, -r * 0.92, -r * 0.62, r * 0.56, r * 1.24, r * 0.2);
    ctx.fill();
    ctx.stroke();
    // Dual exhaust heat glow
    const ember = 0.65 + Math.sin(time * 10) * 0.25;
    ctx.fillStyle = `rgba(251, 146, 60, ${ember.toFixed(2)})`;
    ctx.fillRect(-r * 0.98, -r * 0.44, r * 0.16, r * 0.26);
    ctx.fillRect(-r * 0.98, r * 0.18, r * 0.16, r * 0.26);

    // Broad Armored Torso
    ctx.fillStyle = flash ? '#FFFFFF' : '#451A03';
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, -r * 0.55, -r * 0.78, r * 1.05, r * 1.56, r * 0.3);
    ctx.fill();
    ctx.stroke();

    // Right Exo-Arm & Heavy Plasma Cannon (+Y side pointing +X)
    ctx.fillStyle = flash ? '#FFFFFF' : '#78350F';
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 1.2;
    roundRectPath(ctx, -r * 0.1, r * 0.52, r * 0.8, r * 0.38, r * 0.12);
    ctx.fill();
    ctx.stroke();

    // Heavy Plasma Cannon assembly
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1;
    roundRectPath(ctx, r * 0.25, r * 0.42, r * 1.15, r * 0.44, r * 0.1);
    ctx.fill();
    ctx.stroke();
    // Glowing orange plasma coils & muzzle
    ctx.fillStyle = '#FB923C';
    ctx.fillRect(r * 0.55, r * 0.48, r * 0.58, r * 0.12);
    ctx.fillRect(r * 0.55, r * 0.68, r * 0.58, r * 0.12);
    ctx.fillStyle = '#FED7AA';
    ctx.fillRect(r * 1.25, r * 0.53, r * 0.2, r * 0.22);

    if (muzzleFlash > 0.02) {
      ctx.fillStyle = `rgba(251, 146, 60, ${Math.min(1, muzzleFlash).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(r * 1.52, r * 0.64, r * 0.36 * (0.6 + muzzleFlash * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }

    // Left Exo-Arm holding Curved Frontal Energy Shield (-Y / +X side)
    ctx.fillStyle = flash ? '#FFFFFF' : '#78350F';
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 1.2;
    roundRectPath(ctx, -r * 0.05, -r * 0.92, r * 0.72, r * 0.36, r * 0.12);
    ctx.fill();
    ctx.stroke();

    // Shield Emitter Gauntlet
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.3;
    roundRectPath(ctx, r * 0.42, -r * 0.98, r * 0.32, r * 0.5, r * 0.1);
    ctx.fill();
    ctx.stroke();

    // Curved Energy Shield Arc (glows brighter when shieldHp > 0)
    const shieldAlpha = shieldHp > 0 ? 0.95 : 0.75;
    ctx.save();
    ctx.strokeStyle = shieldHp > 0 ? `rgba(56, 189, 248, ${shieldAlpha})` : `rgba(250, 204, 21, ${shieldAlpha})`;
    ctx.lineWidth = shieldHp > 0 ? 3.2 : 2.3;
    ctx.beginPath();
    ctx.arc(r * 0.2, -r * 0.15, r * 1.08, -Math.PI * 0.56, Math.PI * 0.12);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.78)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(r * 0.2, -r * 0.15, r * 1.02, -Math.PI * 0.48, Math.PI * 0.06);
    ctx.stroke();
    ctx.restore();

    // Massive Layered Shoulder Pauldrons
    for (const side of [-1, 1]) {
      ctx.fillStyle = flash ? '#FFFFFF' : '#B45309';
      ctx.strokeStyle = '#FCD34D';
      ctx.lineWidth = 1.3;
      roundRectPath(ctx, -r * 0.42, side < 0 ? -r * 1.02 : r * 0.48, r * 0.78, r * 0.54, r * 0.18);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FDE68A';
      ctx.fillRect(-r * 0.18, side < 0 ? -r * 0.88 : r * 0.66, r * 0.36, r * 0.14);
    }

    // Heavy Mech Helmet + Slit Visor
    ctx.fillStyle = flash ? '#FFFFFF' : '#1E293B';
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(r * 0.08, 0, r * 0.46, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Armored crest & glowing amber/cyan slit visor
    ctx.fillStyle = '#78350F';
    ctx.fillRect(-r * 0.24, -r * 0.12, r * 0.44, r * 0.24);
    ctx.fillStyle = shieldHp > 0 ? '#38BDF8' : '#FEF08A';
    ctx.fillRect(r * 0.28, -r * 0.28, r * 0.18, r * 0.56);
  } else if (kind === 'valkyrie') {
    // === VALKYRIE: Streamlined Sniper Exo-Recon ===
    // Thin crimson-magenta laser sight projecting from sniper muzzle
    ctx.save();
    ctx.strokeStyle = 'rgba(232, 121, 249, 0.42)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(r * 1.68, 0);
    ctx.lineTo(r * 3.4, 0);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Twin Swept Wing-Stabilizers on Back (-X)
    for (const side of [-1, 1]) {
      ctx.fillStyle = flash ? '#FFFFFF' : '#2E1065';
      ctx.strokeStyle = '#E879F9';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.18, side * r * 0.32);
      ctx.lineTo(-r * 1.05, side * r * 1.08);
      ctx.lineTo(-r * 0.85, side * r * 0.45);
      ctx.lineTo(-r * 0.55, side * r * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Glowing wingtip
      ctx.fillStyle = '#F5D0FE';
      ctx.beginPath();
      ctx.arc(-r * 0.98, side * r * 1.0, r * 0.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sleek Exo-Torso
    ctx.fillStyle = flash ? '#FFFFFF' : '#1E1B4B';
    ctx.strokeStyle = '#C084FC';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(r * 0.55, 0);
    ctx.lineTo(r * 0.1, -r * 0.62);
    ctx.lineTo(-r * 0.62, -r * 0.42);
    ctx.lineTo(-r * 0.62, r * 0.42);
    ctx.lineTo(r * 0.1, r * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Both Arms gripping Long Sniper Railgun along centerline
    ctx.fillStyle = flash ? '#FFFFFF' : '#3B0764';
    ctx.strokeStyle = '#E879F9';
    ctx.lineWidth = 1.1;
    roundRectPath(ctx, -r * 0.05, -r * 0.62, r * 0.58, r * 0.28, r * 0.1);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, 0, r * 0.34, r * 0.62, r * 0.28, r * 0.1);
    ctx.fill();
    ctx.stroke();

    // Long Sniper Railgun
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    roundRectPath(ctx, -r * 0.1, -r * 0.16, r * 1.2, r * 0.32, r * 0.08);
    ctx.fill();
    ctx.stroke();
    // Twin accelerator rails + glowing magenta core
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(r * 0.42, -r * 0.14, r * 1.25, r * 0.09);
    ctx.fillRect(r * 0.42, r * 0.05, r * 1.25, r * 0.09);
    ctx.fillStyle = '#E879F9';
    ctx.fillRect(r * 0.35, -r * 0.04, r * 1.15, r * 0.08);

    if (muzzleFlash > 0.02) {
      ctx.fillStyle = `rgba(240, 171, 252, ${Math.min(1, muzzleFlash).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(r * 1.72, 0, r * 0.32 * (0.6 + muzzleFlash * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }

    // Angled Recon Shoulder Pauldrons
    for (const side of [-1, 1]) {
      ctx.fillStyle = flash ? '#FFFFFF' : '#4C1D95';
      ctx.strokeStyle = '#E879F9';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(r * 0.18, side * r * 0.44);
      ctx.lineTo(r * 0.02, side * r * 0.84);
      ctx.lineTo(-r * 0.36, side * r * 0.68);
      ctx.lineTo(-r * 0.26, side * r * 0.36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Recon Helmet + Asymmetric Optical Sniper Visor
    ctx.fillStyle = flash ? '#FFFFFF' : '#0F172A';
    ctx.strokeStyle = '#E879F9';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(r * 0.05, 0, r * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing optical visor strip & target eye lens
    ctx.fillStyle = '#F5D0FE';
    ctx.beginPath();
    ctx.arc(r * 0.14, 0, r * 0.31, -0.75, 0.75);
    ctx.lineWidth = 2.1;
    ctx.strokeStyle = '#F0ABFC';
    ctx.stroke();
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.arc(r * 0.34, r * 0.12, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // === NOVA: Technomancer Support Exo-Engineer ===
    // Large Glowing Turquoise Cryo/Stasis Backpack (-X side)
    ctx.fillStyle = flash ? '#FFFFFF' : '#064E3B';
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 1.3;
    roundRectPath(ctx, -r * 0.96, -r * 0.66, r * 0.58, r * 1.32, r * 0.22);
    ctx.fill();
    ctx.stroke();
    // Twin turquoise energy canisters on pack
    ctx.fillStyle = '#2DD4BF';
    roundRectPath(ctx, -r * 0.88, -r * 0.54, r * 0.32, r * 0.42, r * 0.12);
    ctx.fill();
    roundRectPath(ctx, -r * 0.88, r * 0.12, r * 0.32, r * 0.42, r * 0.12);
    ctx.fill();
    // Spinning nano-turbine in center of backpack
    ctx.save();
    ctx.translate(-r * 0.66, 0);
    ctx.rotate(time * 4.5);
    ctx.strokeStyle = '#A7F3D0';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.16, 0);
    ctx.lineTo(r * 0.16, 0);
    ctx.moveTo(0, -r * 0.16);
    ctx.lineTo(0, r * 0.16);
    ctx.stroke();
    ctx.restore();

    // Tech Exo-Torso
    ctx.fillStyle = flash ? '#FFFFFF' : '#022C22';
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 1.4;
    roundRectPath(ctx, -r * 0.48, -r * 0.68, r * 0.94, r * 1.36, r * 0.28);
    ctx.fill();
    ctx.stroke();

    // Right & Left Tech Gauntlets holding Stasis Emitter Gun (+X)
    ctx.fillStyle = flash ? '#FFFFFF' : '#065F46';
    ctx.strokeStyle = '#6EE7B7';
    ctx.lineWidth = 1.1;
    roundRectPath(ctx, 0, -r * 0.72, r * 0.6, r * 0.3, r * 0.1);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, 0, r * 0.42, r * 0.66, r * 0.3, r * 0.1);
    ctx.fill();
    ctx.stroke();

    // Stasis Emitter Rifle
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = '#2DD4BF';
    ctx.lineWidth = 1.1;
    roundRectPath(ctx, r * 0.25, -r * 0.18, r * 0.95, r * 0.36, r * 0.12);
    ctx.fill();
    ctx.stroke();
    // Glowing stasis ring at muzzle
    ctx.strokeStyle = '#99F6E4';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(r * 1.28, 0, r * 0.22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#5EEAD4';
    ctx.beginPath();
    ctx.arc(r * 1.28, 0, r * 0.11, 0, Math.PI * 2);
    ctx.fill();

    if (muzzleFlash > 0.02) {
      ctx.fillStyle = `rgba(94, 234, 212, ${Math.min(1, muzzleFlash).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(r * 1.36, 0, r * 0.34 * (0.6 + muzzleFlash * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }

    // Rounded Tech Shoulder Pauldrons
    for (const side of [-1, 1]) {
      ctx.fillStyle = flash ? '#FFFFFF' : '#047857';
      ctx.strokeStyle = '#6EE7B7';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(-r * 0.05, side * r * 0.68, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Rounded Tech Helmet + Bright Turquoise Full Visor
    ctx.fillStyle = flash ? '#FFFFFF' : '#0F172A';
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(r * 0.08, 0, r * 0.44, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#2DD4BF';
    ctx.beginPath();
    ctx.arc(r * 0.16, 0, r * 0.32, -0.95, 0.95);
    ctx.fill();
    ctx.fillStyle = '#CCFBF1';
    ctx.beginPath();
    ctx.arc(r * 0.24, -r * 0.08, r * 0.09, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Nova's Orbiting Repair Mini-Drone (circles smoothly around her in world coordinates)
  if (kind === 'nova') {
    const orbitAngle = time * 2.8;
    const orbitR = r * 1.52;
    const dx = x + Math.cos(orbitAngle) * orbitR;
    const dy = y + Math.sin(orbitAngle) * orbitR;
    ctx.save();
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.32)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(dx, dy);
    ctx.stroke();

    ctx.translate(dx, dy);
    ctx.rotate(orbitAngle + Math.PI / 2);
    ctx.fillStyle = '#064E3B';
    ctx.strokeStyle = '#6EE7B7';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(r * 0.34, 0);
    ctx.lineTo(-r * 0.22, -r * 0.26);
    ctx.lineTo(-r * 0.12, 0);
    ctx.lineTo(-r * 0.22, r * 0.26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#A7F3D0';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Energy shield bubble if shielded
  if (shieldHp > 0) {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.88)';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Crisp golden Hero Crown marker above hero
  if (showBadge) {
    const cyBadge = y - r - 7;
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#090E1A';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(x - 4.2, cyBadge + 2.5);
    ctx.lineTo(x - 4.5, cyBadge - 2.2);
    ctx.lineTo(x - 1.8, cyBadge + 0.3);
    ctx.lineTo(x, cyBadge - 3.2);
    ctx.lineTo(x + 1.8, cyBadge + 0.3);
    ctx.lineTo(x + 4.5, cyBadge - 2.2);
    ctx.lineTo(x + 4.2, cyBadge + 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * 2.5D-дизайн «Шахты алмазов» (2×2): бронированный шахтный ствол,
 * мощная буровая установка, светящиеся жилы алмазов, контейнеры и голубое свечение.
 */
function drawDiamondMine(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  cx: number,
  cy: number,
  u: number,
  tier: number,
  time: number,
  flash: boolean
) {
  const pulse = 0.55 + 0.45 * Math.sin(time * 3.1);
  const pad = u * 0.08;
  const rx = bx + pad;
  const ry = by + pad;
  const rw = bw - pad * 2;
  const rh = bh - pad * 2;

  ctx.fillStyle = flash ? '#38BDF8' : '#0F172A';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = Math.max(1.2, u * 0.035);
  ctx.beginPath();
  ctx.roundRect(rx, ry, rw, rh, u * 0.14);
  ctx.fill();
  ctx.stroke();

  const deckGrad = ctx.createLinearGradient(rx, ry, rx, ry + rh);
  deckGrad.addColorStop(0, '#1E293B');
  deckGrad.addColorStop(1, '#0B1220');
  ctx.fillStyle = deckGrad;
  ctx.beginPath();
  ctx.roundRect(rx + u * 0.08, ry + u * 0.08, rw - u * 0.16, rh - u * 0.16, u * 0.1);
  ctx.fill();

  const veinCoords = [
    { x: rx + u * 0.24, y: ry + u * 0.28, a: -0.4 },
    { x: rx + rw - u * 0.24, y: ry + u * 0.28, a: 0.45 },
    { x: rx + u * 0.26, y: ry + rh - u * 0.26, a: 0.35 },
    { x: rx + rw - u * 0.26, y: ry + rh - u * 0.26, a: -0.35 },
  ];
  for (const v of veinCoords) {
    ctx.save();
    ctx.translate(v.x, v.y);
    ctx.rotate(v.a);
    ctx.fillStyle = `rgba(56, 189, 248, ${(0.65 + pulse * 0.35).toFixed(2)})`;
    ctx.beginPath();
    ctx.moveTo(0, -u * 0.16);
    ctx.lineTo(u * 0.09, 0);
    ctx.lineTo(0, u * 0.12);
    ctx.lineTo(-u * 0.09, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.moveTo(0, -u * 0.1);
    ctx.lineTo(u * 0.04, 0);
    ctx.lineTo(0, u * 0.06);
    ctx.lineTo(-u * 0.04, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const shaftR = u * 0.48;
  const glowGrad = ctx.createRadialGradient(cx, cy, shaftR * 0.1, cx, cy, shaftR * 1.15);
  glowGrad.addColorStop(0, `rgba(186, 230, 253, ${(0.85 + pulse * 0.15).toFixed(2)})`);
  glowGrad.addColorStop(0.42, `rgba(56, 189, 248, ${(0.6 + pulse * 0.25).toFixed(2)})`);
  glowGrad.addColorStop(0.76, `rgba(168, 85, 247, ${(0.4 + pulse * 0.2).toFixed(2)})`);
  glowGrad.addColorStop(1, 'rgba(15, 23, 42, 0.95)');
  ctx.fillStyle = glowGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, shaftR, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = Math.max(1.8, u * 0.06);
  ctx.beginPath();
  ctx.arc(cx, cy, shaftR, 0, Math.PI * 2);
  ctx.stroke();

  const boxW = u * 0.26;
  const boxH = u * 0.44;
  for (const side of [-1, 1]) {
    const bxSide = cx + side * (u * 0.68) - boxW / 2;
    const bySide = cy - boxH / 2;
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(bxSide, bySide, boxW, boxH, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(bxSide + 3, bySide + 4, boxW - 6, boxH * 0.34);
    ctx.fillStyle = '#C084FC';
    ctx.fillRect(bxSide + 3, bySide + boxH * 0.48, boxW - 6, boxH * 0.34);
  }

  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = Math.max(1.5, u * 0.045);
  const legDist = u * 0.44;
  for (const [lx, ly] of [
    [-legDist, -legDist],
    [legDist, -legDist],
    [-legDist, legDist],
    [legDist, legDist],
  ]) {
    ctx.beginPath();
    ctx.moveTo(cx + lx, cy + ly);
    ctx.lineTo(cx, cy - u * 0.14);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(cx, cy - u * 0.08);
  ctx.rotate(time * (1.8 + tier * 0.45));
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, u * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = i % 2 === 0 ? '#7DD3FC' : '#C084FC';
    ctx.fillRect(-u * 0.04, -u * 0.18, u * 0.08, u * 0.1);
  }
  ctx.restore();

  const topY = cy - u * 0.22;
  ctx.fillStyle = '#E0F2FE';
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx, topY - u * 0.16);
  ctx.lineTo(cx + u * 0.11, topY);
  ctx.lineTo(cx, topY + u * 0.12);
  ctx.lineTo(cx - u * 0.11, topY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

