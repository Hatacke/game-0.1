import { formatDuration } from '../data/baseGridConfig';
import {
  BuildingVisualTier,
  getBuildingSprite,
  getBuildingVisualTier,
  hasCustomTierSprite,
} from './buildingSprites';
import { getHeroSprite, getHeroWalkSheet } from './heroSprites';
import {
  BaseConstructionRenderState,
  BaseOutpostTerrainOptions,
  BaseStructureRenderOptions,
  RenderableStructureId,
  draw25DFoundation,
  draw25DVolumeBox,
  drawAlloyFactory25D,
  drawBaseOutpostTerrain,
  drawCommandCenter25D,
  drawEnergyReactor25D,
  drawEnergyWall25D,
  drawExpeditionHangar25D,
  drawHeroPost25D,
  drawNanoIncubator25D,
  drawOrbitalOrTrade25D,
  drawPlasmaSynthesizer25D,
  drawRadialBloom,
  drawStorage25D,
  drawSynthesisLab25D,
  drawTinyLevelBadge,
  drawTrap25D,
  drawWeaponForge25D,
  drawWorkshopOrDock25D,
  getVisualRole,
  roundRectPath,
} from './base25DPrimitives';
import {
  drawCryoTower25D,
  drawDomeGenerator25D,
  drawFlameBunker25D,
  drawInfernoEmitter25D,
  drawLaserTower25D,
  drawOverclockTower25D,
  drawPlasmaMortar25D,
  drawPulseTurret25D,
  drawRadar25D,
  drawRailTower25D,
  drawTeslaCoil25D,
} from './base25DTurrets';

export type {
  RenderableStructureId,
  BaseStructureRenderOptions,
  BaseOutpostTerrainOptions,
  BaseConstructionRenderState,
};
export { drawBaseOutpostTerrain };

/**
 * Реестр зданий с чистой 4-тировой эволюцией («рост масштаба 1.00× / 1.05× / 1.10× / 1.15× + ровно 1 выразительная деталь на ступень»,
 * без свечения и визуального шума). Командный Центр использует свои отдельные тир-спрайты `_t2.._t4`,
 * Энергостены — 4-тировый авто-тайлинг, Ловушки — масштабирование + утолщение обода.
 */
const TIER_EVOLVED_BUILDING_IDS = new Set<RenderableStructureId>([
  // Экономика
  'alloy_factory',
  'energy_reactor',
  'plasma_synthesizer',
  'nano_incubator',
  'diamond_mine',
  'alloy_storage',
  'plasma_storage',
  'nanite_bunker',
  // Инфраструктура
  'synthesis_lab',
  'expedition_hangar',
  'consumables_workshop',
  'weapon_forge',
  'radar_array',
  // Оборона
  'turret_perimeter',
  'mortar_battery',
  'laser_tower',
  'cryo_tower',
  'flame_bunker',
  'rail_tower',
  'tesla_coil',
  'early_warning_radar',
  'overclock_tower',
  'inferno_emitter',
  'dome_generator',
  // Посты Героев
  'hero_post_titan',
  'hero_post_valkyrie',
  'hero_post_nova',
]);

function getTierAccentColor(defId: RenderableStructureId): string {
  switch (defId) {
    case 'alloy_factory':
    case 'alloy_storage':
    case 'weapon_forge':
    case 'mortar_battery':
    case 'flame_bunker':
    case 'inferno_emitter':
    case 'overclock_tower':
    case 'hero_post_titan':
      return '#F59E0B';
    case 'plasma_synthesizer':
    case 'plasma_storage':
    case 'tesla_coil':
    case 'consumables_workshop':
    case 'hero_post_valkyrie':
      return '#C084FC';
    case 'nano_incubator':
    case 'nanite_bunker':
    case 'hero_post_nova':
    case 'expedition_hangar':
      return '#34D399';
    default:
      return '#38BDF8';
  }
}

/**
 * Чистый, нешумный постамент тира (БЕЗ свечения, колец, заклёпок и частиц, 0 ctx.shadowBlur):
 * - Тир II (Ур. 5–9): ровно 1 деталь — единый утолщённый матово-золотой цоколь-окантовка под основанием.
 * - Тир III (Ур. 10–14): ровно 1 деталь — массивный двухуровневый постамент с крупным фронтальным щитком-эмблемой.
 * - Тир IV Омега (Ур. 15): чистый постамент + ровно 1 верхняя деталь — крупный золотой гребень/шпиль вверху силуэта.
 */
function drawCleanTierBaseBack(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  vTier: BuildingVisualTier
) {
  const pad = Math.max(2, u * 0.045);
  const fx = x + pad;
  const fy = y + pad + h * 0.1;
  const fw = w - pad * 2;
  const fh = h - pad * 2 - h * 0.1;
  const rad = Math.max(4, u * 0.13);

  if (vTier === 2) {
    // Тир II: единая сплошная матово-золотая окантовка-цоколь под основанием (без сегментов и заклёпок)
    const plinthH = Math.max(3, u * 0.09);
    ctx.fillStyle = '#8F621B';
    roundRectPath(ctx, fx, fy + plinthH * 0.65, fw, fh, rad);
    ctx.fill();

    ctx.fillStyle = '#1E293B';
    roundRectPath(ctx, fx, fy, fw, fh - plinthH * 0.25, rad);
    ctx.fill();

    ctx.strokeStyle = '#D9A441';
    ctx.lineWidth = Math.max(1.8, u * 0.045);
    ctx.stroke();
    return;
  }

  // Тир III и Тир IV: массивный двухуровневый бронированный постамент
  const depth = Math.max(4.5, u * (vTier === 4 ? 0.13 : 0.11));
  const stepIn = Math.max(3, u * 0.075);

  // Нижняя ступень (тёмный сапфир + передняя грань)
  ctx.fillStyle = '#0F172A';
  roundRectPath(ctx, fx - 1, fy + depth * 0.55, fw + 2, fh, rad);
  ctx.fill();

  ctx.fillStyle = '#1E293B';
  roundRectPath(ctx, fx - 1, fy, fw + 2, fh - depth * 0.3, rad);
  ctx.fill();
  ctx.strokeStyle = vTier === 4 ? '#E7B94E' : '#D9A441';
  ctx.lineWidth = Math.max(1.6, u * 0.04);
  ctx.stroke();

  // Верхняя ступень постамента
  ctx.fillStyle = '#28354D';
  roundRectPath(
    ctx,
    fx + stepIn,
    fy + stepIn * 0.45,
    fw - stepIn * 2,
    fh - depth * 0.3 - stepIn * 1.1,
    Math.max(3, rad * 0.75)
  );
  ctx.fill();
  ctx.strokeStyle = '#0B1220';
  ctx.lineWidth = 1;
  ctx.stroke();
}

/**
 * Передний акцент тира (строго 1 выразительная деталь, без корон, свечения и частиц):
 * - Тир III (Ур. 10–14): фронтальный щиток-эмблема с матово-золотой окантовкой по центру передней грани.
 * - Тир IV Омега (Ур. 15): укрупнённый золотой щиток-эмблема по центру передней грани (без короны сверху!).
 */
function drawCleanTierDetailFront(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  _u: number,
  vTier: BuildingVisualTier,
  accentColor: string
) {
  const cx = x + w / 2;

  if (vTier >= 3) {
    const isOmega = vTier === 4;
    const sw = Math.max(isOmega ? 13 : 11, w * (isOmega ? 0.32 : 0.27));
    const sh = Math.max(isOmega ? 9 : 8, h * (isOmega ? 0.21 : 0.18));
    const sy = y + h - sh * 0.62;

    ctx.fillStyle = isOmega ? '#1A243A' : '#141D30';
    ctx.strokeStyle = isOmega ? '#F7D77E' : '#D9A441';
    ctx.lineWidth = isOmega ? 1.9 : 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - sw * 0.5, sy - sh * 0.45);
    ctx.lineTo(cx + sw * 0.5, sy - sh * 0.45);
    ctx.lineTo(cx + sw * 0.42, sy + sh * 0.18);
    ctx.lineTo(cx, sy + sh * 0.55);
    ctx.lineTo(cx - sw * 0.42, sy + sh * 0.18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Центральный кристалл ресурса внутри щитка
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.moveTo(cx, sy - sh * 0.26);
    ctx.lineTo(cx + sw * 0.22, sy + sh * 0.04);
    ctx.lineTo(cx, sy + sh * 0.3);
    ctx.lineTo(cx - sw * 0.22, sy + sh * 0.04);
    ctx.closePath();
    ctx.fill();
  }
}

function drawConstructionFoundation25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number
) {
  const pad = Math.max(2, u * 0.06);
  const fx = x + pad;
  const fy = y + pad;
  const fw = w - pad * 2;
  const fh = h - pad * 2;
  const depth = Math.max(4, u * 0.12);

  // Soft 2.5D ground shadow
  ctx.fillStyle = 'rgba(2, 6, 23, 0.52)';
  roundRectPath(ctx, fx + 3, fy + 4, fw, fh, 5);
  ctx.fill();

  // Extruded concrete bevel wall (front/bottom face)
  ctx.fillStyle = '#1E293B';
  roundRectPath(ctx, fx, fy + depth * 0.4, fw, fh - depth * 0.4, 5);
  ctx.fill();

  // Top foundation slab
  const slabGrad = ctx.createLinearGradient(fx, fy, fx + fw, fy + fh);
  slabGrad.addColorStop(0, '#334155');
  slabGrad.addColorStop(0.5, '#1E293B');
  slabGrad.addColorStop(1, '#0F172A');
  ctx.fillStyle = slabGrad;
  roundRectPath(ctx, fx, fy, fw, fh - depth * 0.45, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Rebar grid / mounting blueprint lines
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(fx + fw * 0.25, fy + 4);
  ctx.lineTo(fx + fw * 0.25, fy + fh - depth * 0.45 - 4);
  ctx.moveTo(fx + fw * 0.75, fy + 4);
  ctx.lineTo(fx + fw * 0.75, fy + fh - depth * 0.45 - 4);
  ctx.moveTo(fx + 4, fy + (fh - depth * 0.45) * 0.5);
  ctx.lineTo(fx + fw - 4, fy + (fh - depth * 0.45) * 0.5);
  ctx.stroke();

  // Corner steel anchor plates
  const bolt = Math.max(2.2, u * 0.065);
  ctx.fillStyle = '#64748B';
  ctx.fillRect(fx + 3, fy + 3, bolt, bolt);
  ctx.fillRect(fx + fw - 3 - bolt, fy + 3, bolt, bolt);
  ctx.fillRect(fx + 3, fy + fh - depth * 0.45 - 3 - bolt, bolt, bolt);
  ctx.fillRect(fx + fw - 3 - bolt, fy + fh - depth * 0.45 - 3 - bolt, bolt, bolt);
}

function drawConstructionOverlay25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  time: number,
  construction: BaseConstructionRenderState
) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const pad = Math.max(1.5, u * 0.04);
  const bx = x + pad;
  const by = y + pad;
  const bw = w - pad * 2;
  const bh = h - pad * 2;
  const stripeW = Math.max(2.6, Math.min(4.2, u * 0.075));

  ctx.save();

  // 1) Yellow-black diagonal hazard tape perimeter
  ctx.save();
  roundRectPath(ctx, bx, by, bw, bh, 5);
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = stripeW + 1.4;
  ctx.stroke();

  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = stripeW;
  ctx.setLineDash([5.5, 4.5]);
  ctx.lineDashOffset = -time * 12;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // 2) Translucent holographic construction scaffolding (vertical struts + laser cross-bracing)
  const lift = Math.max(6, u * 0.22);
  const corners = [
    { x: bx + 3, y: by + 3 },
    { x: bx + bw - 3, y: by + 3 },
    { x: bx + bw - 3, y: by + bh - 3 },
    { x: bx + 3, y: by + bh - 3 },
  ];

  // Subtle holographic tint veil + scanning laser band
  const scanT = (time * 0.55) % 1;
  const scanY = by + bh - scanT * bh;
  ctx.save();
  roundRectPath(ctx, bx + 2, by + 2, bw - 4, bh - 4, 4);
  ctx.clip();
  const holoGrad = ctx.createLinearGradient(bx, by, bx, by + bh);
  holoGrad.addColorStop(0, 'rgba(56, 189, 248, 0.07)');
  holoGrad.addColorStop(0.5, 'rgba(251, 146, 60, 0.05)');
  holoGrad.addColorStop(1, 'rgba(56, 189, 248, 0.14)');
  ctx.fillStyle = holoGrad;
  ctx.fillRect(bx, by, bw, bh);

  const beamGrad = ctx.createLinearGradient(bx, scanY - 6, bx, scanY + 6);
  beamGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
  beamGrad.addColorStop(0.5, 'rgba(125, 211, 252, 0.42)');
  beamGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = beamGrad;
  ctx.fillRect(bx, scanY - 6, bw, 12);
  ctx.restore();

  // Top scaffolding frame (elevated in 2.5D Y)
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.62)';
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y - lift);
  ctx.lineTo(corners[1].x, corners[1].y - lift);
  ctx.lineTo(corners[2].x, corners[2].y - lift);
  ctx.lineTo(corners[3].x, corners[3].y - lift);
  ctx.closePath();
  ctx.stroke();

  // Vertical holographic pillars + diagonal X-bracing on front face
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.52)';
  ctx.lineWidth = 1.25;
  for (const c of corners) {
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(c.x, c.y - lift);
    ctx.stroke();

    // Glowing corner node
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(c.x, c.y - lift, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.34)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(corners[3].x, corners[3].y);
  ctx.lineTo(corners[2].x, corners[2].y - lift);
  ctx.moveTo(corners[2].x, corners[2].y);
  ctx.lineTo(corners[3].x, corners[3].y - lift);
  ctx.stroke();

  // 3) Orbiting mini builder drone + active welding beam & animated sparks
  const orbitAngle = time * 1.65 + (x * 0.03 + y * 0.05);
  const orbitRx = bw * 0.44;
  const orbitRy = bh * 0.36;
  const droneX = cx + Math.cos(orbitAngle) * orbitRx;
  const droneY = cy - lift * 0.45 + Math.sin(orbitAngle) * orbitRy;

  const weldX = cx + Math.cos(orbitAngle + 0.4) * (bw * 0.18);
  const weldY = cy + Math.sin(orbitAngle + 0.4) * (bh * 0.14);
  const weldingOn = Math.sin(time * 9.5 + x) > -0.25;

  if (weldingOn) {
    // Welding laser beam from drone to building
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(droneX, droneY + 2);
    ctx.lineTo(weldX, weldY);
    ctx.stroke();

    // Welding hot spot glow
    drawRadialBloom(ctx, weldX, weldY, Math.max(6, u * 0.18), 'rgba(254, 240, 138, 0.95)', 'rgba(249, 115, 22, 0.35)', 0.9);

    // Bursting welding sparks
    for (let i = 0; i < 6; i++) {
      const spPhase = (time * 3.8 + i * 0.19) % 1;
      const spAngle = i * 1.15 + Math.floor(time * 3.8) * 0.7;
      const spDist = spPhase * Math.max(7, u * 0.24);
      const sx = weldX + Math.cos(spAngle) * spDist;
      const sy = weldY + Math.sin(spAngle) * spDist + spPhase * spPhase * 5;
      const alpha = Math.max(0, 1 - spPhase);
      ctx.fillStyle = i % 2 === 0 ? `rgba(254, 240, 138, ${alpha.toFixed(2)})` : `rgba(251, 146, 60, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.35 * alpha + 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Drone ground shadow
  ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
  ctx.beginPath();
  ctx.ellipse(droneX, droneY + 7, 4.4, 2.3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Mini builder drone chassis (amber industrial utility drone)
  const bob = Math.sin(time * 8) * 1.1;
  ctx.save();
  ctx.translate(droneX, droneY + bob);
  // Rotor glow ring
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
  ctx.stroke();
  // Hull
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Optical sensor eye
  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.arc(1.1, -0.4, 1.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Subtle progress pulse ring at base when nearly done (< 30s)
  if (construction.remainingSec > 0 && construction.remainingSec < 30) {
    const readyPulse = 0.5 + Math.sin(time * 7) * 0.35;
    ctx.strokeStyle = `rgba(52, 211, 153, ${readyPulse.toFixed(2)})`;
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, bx - 2, by - 2, bw + 4, bh + 4, 6);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawConstructionTimerPlate(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  construction: BaseConstructionRenderState,
  time: number
) {
  const cx = x + w / 2;
  const label = formatDuration(construction.remainingSec);
  const isFree = construction.remainingSec < 30;
  const plateW = Math.max(58, Math.min(88, w + 16));
  const plateH = 22;
  const px = cx - plateW / 2;
  const py = y - plateH - 6;

  ctx.save();

  // Drop shadow & dark tactical plate
  ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
  roundRectPath(ctx, px, py, plateW, plateH, 5);
  ctx.fill();
  ctx.strokeStyle = isFree
    ? `rgba(52, 211, 153, ${(0.72 + Math.sin(time * 6) * 0.25).toFixed(2)})`
    : 'rgba(56, 189, 248, 0.65)';
  ctx.lineWidth = 1.15;
  ctx.stroke();

  // Remaining time text
  ctx.font = '800 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = isFree ? '#6EE7B7' : '#F8FAFC';
  ctx.fillText(label, cx, py + 7.5);

  // Progress bar track
  const barX = px + 5;
  const barY = py + 14.5;
  const barW = plateW - 10;
  const barH = 4;
  ctx.fillStyle = 'rgba(30, 41, 59, 0.95)';
  roundRectPath(ctx, barX, barY, barW, barH, 2);
  ctx.fill();

  const fillW = Math.max(2, barW * Math.max(0.03, Math.min(1, construction.progress)));
  const fillGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
  if (isFree) {
    fillGrad.addColorStop(0, '#10B981');
    fillGrad.addColorStop(1, '#34D399');
  } else {
    fillGrad.addColorStop(0, '#38BDF8');
    fillGrad.addColorStop(1, '#F59E0B');
  }
  ctx.fillStyle = fillGrad;
  roundRectPath(ctx, barX, barY, fillW, barH, 2);
  ctx.fill();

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
    fillRatio = 0.65,
    construction = null,
    completionFlash = 0,
    expeditionActive = false,
    mastery,
    showLevelBadge = true,
    isGhost = false,
  } = opts;

  const u = Math.min(w, h);
  const cx = x + w / 2;
  const cy = y + h / 2;
  const effectiveLevel = Math.max(1, level);
  const vTier: BuildingVisualTier = getBuildingVisualTier(effectiveLevel);
  const tier: 1 | 2 | 3 = effectiveLevel >= 10 ? 3 : effectiveLevel >= 5 ? 2 : 1;
  const role = getVisualRole(defId);
  const flash = hitFlash > 0.05;

  ctx.save();

  // Selection highlight frame beneath structure
  if (selected) {
    const selPulse = 0.65 + Math.sin(time * 5.2) * 0.25;
    ctx.strokeStyle = `rgba(56, 189, 248, ${selPulse})`;
    ctx.lineWidth = 2.2;
    roundRectPath(ctx, x - 2.5, y - 2.5, w + 5, h + 5, 7);
    ctx.stroke();

    ctx.fillStyle = 'rgba(56, 189, 248, 0.11)';
    ctx.fill();
  }

  // Soft ground ambient glow beneath procedural-only buildings (skipped for crisp raster sprites)
  const hasRasterSprite = Boolean(getBuildingSprite(defId, effectiveLevel));
  if (!compact && !hasRasterSprite && level > 0 && !(construction && construction.isNewBuild)) {
    let glowInner: string | null = null;
    let glowOuter = 'rgba(0,0,0,0)';
    let glowRadiusMult = 0.72;
    let glowAlpha = 0.18;

    switch (defId) {
      case 'command_center':
        glowInner = 'rgba(251, 191, 36, 0.95)';
        glowOuter = 'rgba(56, 189, 248, 0.30)';
        glowRadiusMult = 1.06;
        glowAlpha = 0.28;
        break;
      case 'energy_reactor':
        glowInner = 'rgba(45, 212, 191, 0.95)';
        glowOuter = 'rgba(20, 184, 166, 0.28)';
        glowRadiusMult = 0.76;
        glowAlpha = 0.2;
        break;
      case 'plasma_synthesizer':
      case 'plasma_storage':
        glowInner = 'rgba(217, 70, 239, 0.9)';
        glowOuter = 'rgba(168, 85, 247, 0.28)';
        glowRadiusMult = 0.75;
        glowAlpha = 0.19;
        break;
      case 'nano_incubator':
      case 'nanite_bunker':
        glowInner = 'rgba(52, 211, 153, 0.95)';
        glowOuter = 'rgba(16, 185, 129, 0.26)';
        glowRadiusMult = 0.75;
        glowAlpha = 0.18;
        break;
      case 'diamond_mine':
        glowInner = 'rgba(56, 189, 248, 1)';
        glowOuter = 'rgba(99, 102, 241, 0.34)';
        glowRadiusMult = 0.84;
        glowAlpha = 0.2 + Math.sin(time * 2.8) * 0.025;
        break;
      case 'alloy_factory':
      case 'weapon_forge':
        glowInner = 'rgba(249, 115, 22, 0.9)';
        glowOuter = 'rgba(245, 158, 11, 0.24)';
        glowRadiusMult = 0.72;
        glowAlpha = 0.15;
        break;
      case 'hero_post_titan':
        glowInner = 'rgba(245, 158, 11, 0.95)';
        glowOuter = 'rgba(234, 88, 12, 0.25)';
        glowRadiusMult = 0.74;
        glowAlpha = 0.18;
        break;
      case 'hero_post_valkyrie':
        glowInner = 'rgba(232, 121, 249, 0.95)';
        glowOuter = 'rgba(168, 85, 247, 0.25)';
        glowRadiusMult = 0.74;
        glowAlpha = 0.18;
        break;
      case 'hero_post_nova':
        glowInner = 'rgba(52, 211, 153, 0.95)';
        glowOuter = 'rgba(45, 212, 191, 0.25)';
        glowRadiusMult = 0.74;
        glowAlpha = 0.18;
        break;
      case 'dome_generator':
        glowInner = 'rgba(56, 189, 248, 0.9)';
        glowOuter = 'rgba(45, 212, 191, 0.2)';
        glowRadiusMult = 0.72;
        glowAlpha = 0.14;
        break;
      case 'synthesis_lab':
        glowInner = 'rgba(167, 139, 250, 0.9)';
        glowOuter = 'rgba(139, 92, 246, 0.22)';
        glowRadiusMult = 0.72;
        glowAlpha = 0.16;
        break;
      default:
        break;
    }

    if (glowInner) {
      drawRadialBloom(
        ctx,
        cx,
        cy + h * 0.04,
        Math.max(w, h) * glowRadiusMult,
        glowInner,
        glowOuter,
        glowAlpha
      );
    }

    // Soft layered tactical anchor ring beneath Command Center (zero shadowBlur)
    if (defId === 'command_center') {
      const hqPulse = 0.5 + 0.5 * Math.sin(time * 2.2);
      ctx.save();
      // Subtle translucent outer golden halo ring
      ctx.strokeStyle = `rgba(251, 191, 36, ${(0.18 + hqPulse * 0.1).toFixed(3)})`;
      ctx.lineWidth = 4.2;
      roundRectPath(ctx, x - 3.5, y - 3.5, w + 7, h + 7, 9);
      ctx.stroke();

      // Crisp inner anchor perimeter frame
      ctx.strokeStyle = `rgba(253, 224, 71, ${(0.48 + hqPulse * 0.2).toFixed(3)})`;
      ctx.lineWidth = 1.35;
      roundRectPath(ctx, x - 1.8, y - 1.8, w + 3.6, h + 3.6, 7.5);
      ctx.stroke();

      // 4 subtle golden orientation corner chevrons
      const br = Math.max(6, u * 0.14);
      const bx0 = x - 4.5;
      const by0 = y - 4.5;
      const bx1 = x + w + 4.5;
      const by1 = y + h + 4.5;
      ctx.strokeStyle = `rgba(254, 240, 138, ${(0.55 + hqPulse * 0.25).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bx0, by0 + br); ctx.lineTo(bx0, by0); ctx.lineTo(bx0 + br, by0);
      ctx.moveTo(bx1 - br, by0); ctx.lineTo(bx1, by0); ctx.lineTo(bx1, by0 + br);
      ctx.moveTo(bx0, by1 - br); ctx.lineTo(bx0, by1); ctx.lineTo(bx0 + br, by1);
      ctx.moveTo(bx1 - br, by1); ctx.lineTo(bx1, by1); ctx.lineTo(bx1, by1 - br);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Combat-only turret overclock aura (Base Defense reactor/Overdrive buff; never shown on Base map)
  if (defenseMode && overclocked && level > 0) {
    const ocPulse = 0.5 + Math.sin(time * 7) * 0.35;
    drawRadialBloom(ctx, cx, cy, Math.max(w, h) * 0.66, 'rgba(250,204,21,0.34)', 'rgba(245,158,11,0.08)', ocPulse);
  }

  const drawMainStructure = () => {
    // Energy walls use monolithic 2.5D auto-tiling on the grid & in Base Defense
    // (raster wall sprites remain active as preview icons in Catalog / Inspector)
    const sprite =
      defId === 'energy_wall' && !compact ? null : getBuildingSprite(defId, effectiveLevel);
    if (sprite) {
      const isHqOrCustomTier =
        defId === 'command_center' || hasCustomTierSprite(defId, effectiveLevel);
      const isEvolvedBuilding =
        !compact &&
        !isGhost &&
        !isHqOrCustomTier &&
        TIER_EVOLVED_BUILDING_IDS.has(defId) &&
        vTier >= 2 &&
        level > 0;

      ctx.save();
      if (isGhost) {
        ctx.globalAlpha *= 0.65;
      }

      // 1. Чистая овальная контактная тень под основанием (без свечения и без коробок, 0 ctx.shadowBlur)
      const shadowScale =
        isEvolvedBuilding || (defId === 'command_center' && !compact && !isGhost)
          ? vTier === 4
            ? 1.1
            : vTier === 3
              ? 1.06
              : vTier === 2
                ? 1.03
                : 1.0
          : 1.0;
      ctx.fillStyle = 'rgba(7, 12, 24, 0.38)';
      ctx.beginPath();
      ctx.ellipse(
        cx + (compact ? 1 : 2.5),
        y + h * 0.8,
        w * 0.4 * shadowScale,
        h * 0.19 * shadowScale,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // 2. Чистый постамент тира (только для поэтапно включённых зданий, без колец и шума)
      if (isEvolvedBuilding) {
        drawCleanTierBaseBack(ctx, x, y, w, h, u, vTier);
      }

      // 3. Спрайт здания с чётким ростом масштаба по тиру: 1.00× / 1.05× / 1.10× / 1.15×
      let tierScale = 0.98;
      if (!compact) {
        if (isEvolvedBuilding) {
          tierScale = vTier === 4 ? 1.15 : vTier === 3 ? 1.1 : 1.05;
        } else if (defId === 'command_center' && level > 0) {
          tierScale = vTier === 4 ? 1.08 : vTier === 3 ? 1.05 : vTier === 2 ? 1.02 : 0.98;
        }
      }
      const overhangRatio = compact ? 0.02 : isEvolvedBuilding ? 0.045 : 0.03;
      const drawW = w * tierScale;
      const drawH = h * tierScale;
      const drawX = cx - drawW / 2;
      const drawY = y + h - drawH - h * overhangRatio;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(sprite, drawX, drawY, drawW, drawH);

      // Brief bright impact flash in Base Defense when hit (0 ctx.shadowBlur)
      if (flash) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.36;
        ctx.drawImage(sprite, drawX, drawY, drawW, drawH);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
      }

      // 4. Ровно 1 выразительная передняя/верхняя деталь для Тира III и Тира IV (без свечения и частиц)
      if (isEvolvedBuilding && vTier >= 3) {
        drawCleanTierDetailFront(ctx, x, y, w, h, u, vTier, getTierAccentColor(defId));
      }

      ctx.restore();
      return;
    }

    switch (defId) {
      case 'command_center':
        drawCommandCenter25D(ctx, x, y, w, h, u, tier, time, flash, specId, effectiveLevel);
        break;
      case 'alloy_factory':
        drawAlloyFactory25D(ctx, x, y, w, h, u, time, flash, tier);
        break;
      case 'plasma_synthesizer':
        drawPlasmaSynthesizer25D(ctx, x, y, w, h, u, time, flash, tier);
        break;
      case 'nano_incubator':
        drawNanoIncubator25D(ctx, x, y, w, h, u, time, flash, tier);
        break;
      case 'diamond_mine':
        drawDiamondMine25D(ctx, x, y, w, h, u, effectiveLevel, time, flash);
        break;
      case 'energy_reactor':
        drawEnergyReactor25D(ctx, x, y, w, h, u, time, flash, tier);
        break;
      case 'alloy_storage':
      case 'plasma_storage':
      case 'nanite_bunker':
        drawStorage25D(ctx, defId, x, y, w, h, u, time, fillRatio, flash, tier);
        break;
      case 'weapon_forge':
        drawWeaponForge25D(ctx, x, y, w, h, u, time, flash, tier, specId);
        break;
      case 'synthesis_lab':
        drawSynthesisLab25D(ctx, x, y, w, h, u, time, flash, tier);
        break;
      case 'expedition_hangar':
        drawExpeditionHangar25D(ctx, x, y, w, h, u, time, flash, tier, expeditionActive);
        break;
      case 'consumables_workshop':
        drawUltLab25D(ctx, x, y, w, h, u, time, flash, tier, effectiveLevel);
        break;
      case 'energy_wall':
        if (isGhost) {
          ctx.save();
          ctx.globalAlpha *= 0.65;
          drawEnergyWall25D(ctx, defId, x, y, w, h, effectiveLevel, time, wallNeighbors, flash);
          ctx.restore();
        } else {
          drawEnergyWall25D(ctx, defId, x, y, w, h, effectiveLevel, time, wallNeighbors, flash);
        }
        break;
      case 'emp_mine':
      case 'cryo_trap':
        drawTrap25D(ctx, defId, x, y, w, h, u, time, trapTriggered, flash, vTier);
        break;
      case 'hero_post_titan':
      case 'hero_post_valkyrie':
      case 'hero_post_nova':
        drawHeroPost25D(ctx, defId, x, y, w, h, u, time, flash, tier);
        break;
      case 'turret_perimeter':
        drawPulseTurret25D(ctx, x, y, w, h, u, tier, aimAngle, flash, muzzleFlash, specId);
        break;
      case 'mortar_battery':
        drawPlasmaMortar25D(ctx, x, y, w, h, u, aimAngle, time, flash, muzzleFlash, tier);
        break;
      case 'laser_tower':
        drawLaserTower25D(ctx, x, y, w, h, u, aimAngle, time, flash, muzzleFlash, tier, specId);
        break;
      case 'cryo_tower':
        drawCryoTower25D(ctx, x, y, w, h, u, time, flash, muzzleFlash, tier);
        break;
      case 'tesla_coil':
        drawTeslaCoil25D(ctx, x, y, w, h, u, time, flash, muzzleFlash, tier);
        break;
      case 'rail_tower':
        drawRailTower25D(ctx, x, y, w, h, u, aimAngle, time, flash, muzzleFlash, tier);
        break;
      case 'flame_bunker':
        drawFlameBunker25D(ctx, x, y, w, h, u, aimAngle, time, flash, muzzleFlash, tier);
        break;
      case 'inferno_emitter':
        drawInfernoEmitter25D(ctx, x, y, w, h, u, aimAngle, time, flash, muzzleFlash, tier);
        break;
      case 'overclock_tower':
        drawOverclockTower25D(ctx, x, y, w, h, u, time, flash, tier);
        break;
      case 'dome_generator':
        drawDomeGenerator25D(ctx, x, y, w, h, u, tier, time, specId, flash);
        break;
      case 'radar_array':
        drawRadar25D(ctx, x, y, w, h, u, false, time, flash, tier);
        break;
      case 'early_warning_radar':
        drawRadar25D(ctx, x, y, w, h, u, true, time, flash, tier);
        break;
      default:
        // Safe fallback for any legacy/unknown building IDs in old saves
        drawOrbitalOrTrade25D(ctx, x, y, w, h, u, time, flash);
        break;
    }
  };

  if (construction && construction.isNewBuild && !compact) {
    // New Lv 0->1 construction: concrete/steel foundation + rising holographic blueprint
    drawConstructionFoundation25D(ctx, x, y, w, h, u);
    const buildFrac = Math.max(0.18, Math.min(0.95, construction.progress));
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - 4, y + h * (1 - buildFrac) - 4, w + 8, h * buildFrac + 10);
    ctx.clip();
    ctx.globalAlpha = 0.34 + buildFrac * 0.36;
    drawMainStructure();
    ctx.restore();
  } else {
    // Finished building or upgrading building (operates normally at current level)
    drawMainStructure();
  }

  // Construction scaffolding, hazard perimeter, sparks & mini builder drone
  if (construction && !compact) {
    drawConstructionOverlay25D(ctx, x, y, w, h, u, time, construction);
  }

  // Golden completion flash burst when timer hits 0 or is sped up
  if (completionFlash > 0.01 && !compact) {
    const f = Math.max(0, Math.min(1, completionFlash));
    const expand = 1 - f;
    drawRadialBloom(
      ctx,
      cx,
      cy,
      Math.max(w, h) * (0.55 + expand * 0.55),
      `rgba(254, 240, 138, ${(0.88 * f).toFixed(2)})`,
      `rgba(245, 158, 11, ${(0.32 * f).toFixed(2)})`,
      1
    );
    ctx.strokeStyle = `rgba(250, 204, 21, ${(0.95 * f).toFixed(2)})`;
    ctx.lineWidth = 2.6 * f + 0.8;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(w, h) * (0.38 + expand * 0.65), 0, Math.PI * 2);
    ctx.stroke();
  }

  // Protective energy shield bubble overlay (from Dome Generator)
  if (hasShield && level > 0) {
    const shR = Math.max(w, h) * 0.58;
    const shPulse = 0.25 + Math.sin(time * 4) * 0.08;
    ctx.fillStyle = `rgba(56, 189, 248, ${shPulse * 0.4})`;
    ctx.strokeStyle = `rgba(125, 211, 252, ${shPulse + 0.35})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, shR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Clean map level badge ("Ур.X") at foundation corner — hidden on default zoom unless zoomed in or selected
  const isWallOrTrap =
    defId === 'energy_wall' ||
    defId === 'emp_mine' ||
    defId === 'cryo_trap';
  if (
    !compact &&
    !defenseMode &&
    (showLevelBadge || selected) &&
    (!isWallOrTrap || selected) &&
    level > 0 &&
    u >= 18
  ) {
    drawTinyLevelBadge(ctx, x, y, w, h, u, level, role, tier, mastery);
  }

  ctx.restore();
}

export interface AnimatedHeroDrawOptions {
  isMoving: boolean;
  facingLeft: boolean;
  walkPhase: number;
  idleTime: number;
  flash?: boolean;
}

/**
 * Draws a hero using their real 6-frame (960x160) walk sprite sheet when moving,
 * or their crisp static sprite with subtle calm breathing when standing guard (Idle).
 * Anchored bottom-center to `(x, y)` (feet point). Strictly 0 `ctx.shadowBlur`.
 */
export function drawAnimatedHeroSprite(
  ctx: CanvasRenderingContext2D,
  heroId: 'titan' | 'valkyrie' | 'nova',
  x: number,
  y: number,
  size: number,
  opts: AnimatedHeroDrawOptions
): boolean {
  const { isMoving, facingLeft, walkPhase, idleTime, flash = false } = opts;
  const walkSheet = isMoving ? getHeroWalkSheet(heroId) : null;
  const idleSprite = getHeroSprite(heroId);

  if (isMoving && walkSheet) {
    const frameCount = 6;
    const frameW = Math.floor(walkSheet.naturalWidth / frameCount);
    const frameH = walkSheet.naturalHeight;
    const frame = ((Math.floor(walkPhase) % frameCount) + frameCount) % frameCount;

    ctx.save();
    ctx.translate(x, y);
    // Nova & Valkyrie walk sheets face RIGHT; Titan's cannon & stride lead toward LEFT -> mirror accordingly
    const walkArtFacesLeft = heroId === 'titan';
    const flipWalkX = walkArtFacesLeft ? !facingLeft : facingLeft;
    if (flipWalkX) {
      ctx.scale(-1, 1);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      walkSheet,
      frame * frameW,
      0,
      frameW,
      frameH,
      -size / 2,
      -size * 0.96,
      size,
      size
    );
    if (flash) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.36;
      ctx.drawImage(
        walkSheet,
        frame * frameW,
        0,
        frameW,
        frameH,
        -size / 2,
        -size * 0.96,
        size,
        size
      );
    }
    ctx.restore();
    return true;
  }

  if (idleSprite) {
    const phaseOffset = heroId === 'titan' ? 0 : heroId === 'valkyrie' ? 1.8 : 3.6;
    const breathScaleY = 1 + (0.5 + 0.5 * Math.sin(idleTime * 2.4 + phaseOffset)) * 0.02;
    // Static titan.webp & valkyrie.webp face left (weapons point left); static nova.webp faces right
    const idleArtFacesLeft = heroId === 'valkyrie' || heroId === 'titan';
    const flipX = idleArtFacesLeft ? !facingLeft : facingLeft;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flipX ? -1 : 1, breathScaleY);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(idleSprite, -size / 2, -size * 0.95, size, size);
    if (flash) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.36;
      ctx.drawImage(idleSprite, -size / 2, -size * 0.95, size, size);
    }
    ctx.restore();
    return true;
  }

  return false;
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
  /** True while hero is actively moving (plays 6-frame walk sheet) */
  isMoving?: boolean;
  /** Continuous walk-cycle frame phase (proportional to distance moved; 0..6 wraps) */
  walkPhase?: number;
  /** Optional explicit facing direction so vertical walks don't flicker flipX */
  facingLeft?: boolean;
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
    showBadge = false,
    isMoving = false,
    walkPhase = 0,
    facingLeft,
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

  // Ground contact shadow (0 ctx.shadowBlur)
  ctx.fillStyle = 'rgba(7, 12, 24, 0.44)';
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.66, r * 1.08, r * 0.48, 0, 0, Math.PI * 2);
  ctx.fill();

  const spriteSize = r * (kind === 'titan' ? 3.55 : 3.4);
  const faceLeft = facingLeft !== undefined ? facingLeft : Math.cos(angle) < -0.15;
  const footY = y + r * 0.72;

  const drawnAnimated = drawAnimatedHeroSprite(ctx, kind, x, footY, spriteSize, {
    isMoving,
    facingLeft: faceLeft,
    walkPhase,
    idleTime: time,
    flash,
  });

  if (drawnAnimated) {

    if (muzzleFlash > 0.02) {
      const mx = x + Math.cos(angle) * r * 1.15;
      const my = y + Math.sin(angle) * r * 1.15;
      const mColor =
        kind === 'titan'
          ? `rgba(251, 146, 60, ${Math.min(1, muzzleFlash).toFixed(2)})`
          : kind === 'valkyrie'
            ? `rgba(244, 63, 94, ${Math.min(1, muzzleFlash).toFixed(2)})`
            : `rgba(94, 234, 212, ${Math.min(1, muzzleFlash).toFixed(2)})`;
      ctx.fillStyle = mColor;
      ctx.beginPath();
      ctx.arc(mx, my, r * 0.36 * (0.6 + muzzleFlash * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Oriented 2.5D Exo-Soldier procedural fallback (+X is forward, -Y is left, +Y is right)
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

  if (kind === 'titan') {
    ctx.fillStyle = flash ? '#FFFFFF' : '#1E293B';
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 1.2;
    roundRectPath(ctx, -r * 0.92, -r * 0.62, r * 0.56, r * 1.24, r * 0.2);
    ctx.fill();
    ctx.stroke();
    const ember = 0.65 + Math.sin(time * 10) * 0.25;
    ctx.fillStyle = `rgba(251, 146, 60, ${ember.toFixed(2)})`;
    ctx.fillRect(-r * 0.98, -r * 0.44, r * 0.16, r * 0.26);
    ctx.fillRect(-r * 0.98, r * 0.18, r * 0.16, r * 0.26);

    ctx.fillStyle = flash ? '#FFFFFF' : '#451A03';
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, -r * 0.55, -r * 0.78, r * 1.05, r * 1.56, r * 0.3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = flash ? '#FFFFFF' : '#78350F';
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 1.2;
    roundRectPath(ctx, -r * 0.1, r * 0.52, r * 0.8, r * 0.38, r * 0.12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1;
    roundRectPath(ctx, r * 0.25, r * 0.42, r * 1.15, r * 0.44, r * 0.1);
    ctx.fill();
    ctx.stroke();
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

    ctx.fillStyle = flash ? '#FFFFFF' : '#78350F';
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 1.2;
    roundRectPath(ctx, -r * 0.05, -r * 0.92, r * 0.72, r * 0.36, r * 0.12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.3;
    roundRectPath(ctx, r * 0.42, -r * 0.98, r * 0.32, r * 0.5, r * 0.1);
    ctx.fill();
    ctx.stroke();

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

    ctx.fillStyle = flash ? '#FFFFFF' : '#1E293B';
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(r * 0.08, 0, r * 0.46, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#78350F';
    ctx.fillRect(-r * 0.24, -r * 0.12, r * 0.44, r * 0.24);
    ctx.fillStyle = shieldHp > 0 ? '#38BDF8' : '#FEF08A';
    ctx.fillRect(r * 0.28, -r * 0.28, r * 0.18, r * 0.56);
  } else if (kind === 'valkyrie') {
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
      ctx.fillStyle = '#F5D0FE';
      ctx.beginPath();
      ctx.arc(-r * 0.98, side * r * 1.0, r * 0.1, 0, Math.PI * 2);
      ctx.fill();
    }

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

    ctx.fillStyle = flash ? '#FFFFFF' : '#3B0764';
    ctx.strokeStyle = '#E879F9';
    ctx.lineWidth = 1.1;
    roundRectPath(ctx, -r * 0.05, -r * 0.62, r * 0.58, r * 0.28, r * 0.1);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, 0, r * 0.34, r * 0.62, r * 0.28, r * 0.1);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    roundRectPath(ctx, -r * 0.1, -r * 0.16, r * 1.2, r * 0.32, r * 0.08);
    ctx.fill();
    ctx.stroke();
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

    ctx.fillStyle = flash ? '#FFFFFF' : '#0F172A';
    ctx.strokeStyle = '#E879F9';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(r * 0.05, 0, r * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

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
    ctx.fillStyle = flash ? '#FFFFFF' : '#064E3B';
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 1.3;
    roundRectPath(ctx, -r * 0.96, -r * 0.66, r * 0.58, r * 1.32, r * 0.22);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2DD4BF';
    roundRectPath(ctx, -r * 0.88, -r * 0.54, r * 0.32, r * 0.42, r * 0.12);
    ctx.fill();
    roundRectPath(ctx, -r * 0.88, r * 0.12, r * 0.32, r * 0.42, r * 0.12);
    ctx.fill();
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

    ctx.fillStyle = flash ? '#FFFFFF' : '#022C22';
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 1.4;
    roundRectPath(ctx, -r * 0.48, -r * 0.68, r * 0.94, r * 1.36, r * 0.28);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = flash ? '#FFFFFF' : '#065F46';
    ctx.strokeStyle = '#6EE7B7';
    ctx.lineWidth = 1.1;
    roundRectPath(ctx, 0, -r * 0.72, r * 0.6, r * 0.3, r * 0.1);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, 0, r * 0.42, r * 0.66, r * 0.3, r * 0.1);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = '#2DD4BF';
    ctx.lineWidth = 1.1;
    roundRectPath(ctx, r * 0.25, -r * 0.18, r * 0.95, r * 0.36, r * 0.12);
    ctx.fill();
    ctx.stroke();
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

    for (const side of [-1, 1]) {
      ctx.fillStyle = flash ? '#FFFFFF' : '#047857';
      ctx.strokeStyle = '#6EE7B7';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(-r * 0.05, side * r * 0.68, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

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
  }

  if (shieldHp > 0) {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.88)';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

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

function drawDiamondMine25D(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  u: number,
  tier: number,
  time: number,
  flash: boolean
) {
  const cx = bx + bw / 2;
  const cy = by + bh / 2;
  const pulse = 0.58 + 0.42 * Math.sin(time * 3.2);
  const shimmer = 0.5 + 0.5 * Math.sin(time * 5.4 + 1.1);
  const pad = u * 0.06;
  const rx = bx + pad;
  const ry = by + pad;
  const rw = bw - pad * 2;
  const rh = bh - pad * 2;
  const lipH = Math.max(3, u * 0.08);

  // Soft cast drop shadow (roundRectPath for full Android WebView compatibility)
  ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
  roundRectPath(ctx, rx + u * 0.06, ry + u * 0.09, rw, rh, u * 0.14);
  ctx.fill();

  // Extruded deep sapphire south wall thickness
  ctx.fillStyle = '#0D1E3D';
  roundRectPath(ctx, rx, ry + lipH, rw, rh, u * 0.14);
  ctx.fill();

  // Sapphire-titanium armored outer deck (5 distinct visual stages for Lv. 1..5)
  const lv = Math.max(1, Math.min(5, tier));
  const outerGrad = ctx.createLinearGradient(rx, ry, rx + rw * 0.4, ry + rh);
  outerGrad.addColorStop(0, flash ? '#FFFFFF' : lv >= 5 ? '#3B66A8' : '#2C5894');
  outerGrad.addColorStop(0.5, flash ? '#FFFFFF' : '#1B3B6B');
  outerGrad.addColorStop(1, flash ? '#FFFFFF' : '#112547');
  ctx.fillStyle = outerGrad;
  ctx.strokeStyle = lv >= 5 ? '#FDE047' : lv >= 3 ? '#7DD3FC' : '#38BDF8';
  ctx.lineWidth = Math.max(1.3, u * (lv >= 4 ? 0.045 : 0.036));
  roundRectPath(ctx, rx, ry, rw, rh, u * 0.14);
  ctx.fill();
  ctx.stroke();

  // Top edge bright specular highlight
  ctx.strokeStyle = lv >= 5 ? 'rgba(253, 224, 71, 0.75)' : 'rgba(224, 242, 254, 0.55)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(rx + u * 0.14, ry + 1);
  ctx.lineTo(rx + rw - u * 0.14, ry + 1);
  ctx.stroke();

  // Inner recessed crystal extraction deck
  const deckGrad = ctx.createLinearGradient(rx, ry, rx, ry + rh);
  deckGrad.addColorStop(0, '#1C355E');
  deckGrad.addColorStop(1, '#0B1830');
  ctx.fillStyle = deckGrad;
  roundRectPath(ctx, rx + u * 0.09, ry + u * 0.09, rw - u * 0.18, rh - u * 0.18, u * 0.1);
  ctx.fill();

  // Glowing crystal-blue sapphire veins at the 4 corners
  const veinCoords = [
    { x: rx + u * 0.24, y: ry + u * 0.28, a: -0.4 },
    { x: rx + rw - u * 0.24, y: ry + u * 0.28, a: 0.45 },
    { x: rx + u * 0.26, y: ry + rh - u * 0.26, a: 0.35 },
    { x: rx + rw - u * 0.26, y: ry + rh - u * 0.26, a: -0.35 },
  ];
  for (let i = 0; i < veinCoords.length; i++) {
    const v = veinCoords[i];
    const vGlow = 0.65 + 0.35 * Math.sin(time * 3.8 + i * 1.4);
    ctx.save();
    ctx.translate(v.x, v.y);
    ctx.rotate(v.a);
    ctx.fillStyle = `rgba(125, 211, 252, ${vGlow.toFixed(2)})`;
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(0, -u * 0.125);
    ctx.lineTo(u * 0.07, 0);
    ctx.lineTo(0, u * 0.09);
    ctx.lineTo(-u * 0.07, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Deep shimmering borehole shaft with multi-layered sapphire crystal radiance
  const shaftR = u * 0.37;
  ctx.fillStyle = '#071327';
  ctx.beginPath();
  ctx.arc(cx, cy, shaftR, 0, Math.PI * 2);
  ctx.fill();

  // Vivid shimmering glow rising from the diamond shaft
  drawRadialBloom(
    ctx,
    cx,
    cy,
    shaftR * 1.45,
    `rgba(186, 230, 253, ${(0.72 + shimmer * 0.22).toFixed(2)})`,
    `rgba(56, 189, 248, ${(0.42 + pulse * 0.2).toFixed(2)})`,
    0.88
  );

  const shaftGrad = ctx.createRadialGradient(cx, cy, shaftR * 0.1, cx, cy, shaftR);
  shaftGrad.addColorStop(0, '#E0F2FE');
  shaftGrad.addColorStop(0.45, '#38BDF8');
  shaftGrad.addColorStop(0.82, '#1D4ED8');
  shaftGrad.addColorStop(1, '#08142B');
  ctx.fillStyle = shaftGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, shaftR * 0.78, 0, Math.PI * 2);
  ctx.fill();

  // Polished sapphire-steel borehole collar
  ctx.strokeStyle = '#7DD3FC';
  ctx.lineWidth = Math.max(1.8, u * 0.058);
  ctx.beginPath();
  ctx.arc(cx, cy, shaftR, 0, Math.PI * 2);
  ctx.stroke();

  // Left & Right armored sapphire winch houses with brighter tops
  const boxW = u * 0.24;
  const boxH = u * 0.44;
  for (const side of [-1, 1]) {
    const bxSide = cx + side * (u * 0.66) - boxW / 2;
    const bySide = cy - boxH / 2;
    ctx.fillStyle = '#335785';
    ctx.strokeStyle = lv >= 4 ? '#FDE047' : '#7DD3FC';
    ctx.lineWidth = 1.05;
    roundRectPath(ctx, bxSide, bySide, boxW, boxH, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(bxSide + 2.5, bySide + 4, boxW - 5, 3.5);
    ctx.fillStyle = '#BAE6FD';
    ctx.fillRect(bxSide + 2.5, bySide + boxH - 7, boxW - 5, 2.5);
  }

  // Bright titanium derrick struts converging over the borehole
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = Math.max(1.6, u * 0.048);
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

  // Rotating crystalline drill head
  ctx.save();
  ctx.translate(cx, cy - u * 0.08);
  ctx.rotate(time * (1.8 + tier * 0.45));
  ctx.fillStyle = '#0F254A';
  ctx.strokeStyle = '#7DD3FC';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, u * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = i % 2 === 0 ? '#BAE6FD' : '#38BDF8';
    ctx.fillRect(-u * 0.042, -u * 0.19, u * 0.084, u * 0.11);
  }
  ctx.restore();

  // Faceted glowing diamond pinnacle (grows & gains golden crown at Lv. 4-5)
  const topY = cy - u * (0.2 + lv * 0.012);
  const diaScale = 0.85 + lv * 0.08;
  const diaGrad = ctx.createLinearGradient(cx - u * 0.12 * diaScale, topY - u * 0.16 * diaScale, cx + u * 0.12 * diaScale, topY + u * 0.12 * diaScale);
  diaGrad.addColorStop(0, '#FFFFFF');
  diaGrad.addColorStop(0.5, lv >= 5 ? '#BAE6FD' : '#7DD3FC');
  diaGrad.addColorStop(1, lv >= 5 ? '#38BDF8' : '#2563EB');
  ctx.fillStyle = diaGrad;
  ctx.strokeStyle = lv >= 5 ? '#FDE047' : '#E0F2FE';
  ctx.lineWidth = lv >= 5 ? 1.45 : 1.1;
  ctx.beginPath();
  ctx.moveTo(cx, topY - u * 0.17 * diaScale);
  ctx.lineTo(cx + u * 0.12 * diaScale, topY);
  ctx.lineTo(cx, topY + u * 0.13 * diaScale);
  ctx.lineTo(cx - u * 0.12 * diaScale, topY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Shimmering cross-sparkle on diamond facet
  const spLen = u * (0.09 + shimmer * 0.07);
  ctx.strokeStyle = `rgba(255, 255, 255, ${(0.55 + shimmer * 0.45).toFixed(2)})`;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(cx - spLen, topY - u * 0.05);
  ctx.lineTo(cx + spLen, topY - u * 0.05);
  ctx.moveTo(cx, topY - u * 0.05 - spLen);
  ctx.lineTo(cx, topY - u * 0.05 + spLen);
  ctx.stroke();
}

export interface CollectorResourceBubbleOpts {
  x: number;
  y: number;
  radius: number;
  accent: string;
  glyph?: string;
  resourceKind?: 'alloy' | 'plasma' | 'nanites' | 'diamonds';
  pending: number;
  fillRatio: number;
  isFull: boolean;
  time: number;
}

function drawCollectorVectorIcon(
  ctx: CanvasRenderingContext2D,
  kind: 'alloy' | 'plasma' | 'nanites' | 'diamonds',
  cx: number,
  cy: number,
  color: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (kind === 'alloy') {
    // Minimal crisp wrench matching Lucide Wrench
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-3.6, 3.6);
    ctx.lineTo(1.2, -1.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(2.4, -2.4, 2.3, 0.45, Math.PI * 1.85);
    ctx.stroke();
  } else if (kind === 'plasma') {
    // Purple lightning bolt matching Lucide Zap
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0.8, -5.0);
    ctx.lineTo(-3.6, 0.5);
    ctx.lineTo(-0.2, 0.5);
    ctx.lineTo(-1.0, 5.0);
    ctx.lineTo(3.6, -0.7);
    ctx.lineTo(0.2, -0.7);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'nanites') {
    // Emerald microchip matching Lucide Cpu
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.25;
    ctx.strokeRect(-2.8, -2.8, 5.6, 5.6);
    ctx.fillStyle = color;
    ctx.fillRect(-1.1, -1.1, 2.2, 2.2);
    ctx.beginPath();
    // 8 microchip pins
    ctx.moveTo(-1.3, -2.8); ctx.lineTo(-1.3, -4.6);
    ctx.moveTo(1.3, -2.8); ctx.lineTo(1.3, -4.6);
    ctx.moveTo(-1.3, 2.8); ctx.lineTo(-1.3, 4.6);
    ctx.moveTo(1.3, 2.8); ctx.lineTo(1.3, 4.6);
    ctx.moveTo(-2.8, -1.3); ctx.lineTo(-4.6, -1.3);
    ctx.moveTo(-2.8, 1.3); ctx.lineTo(-4.6, 1.3);
    ctx.moveTo(2.8, -1.3); ctx.lineTo(4.6, -1.3);
    ctx.moveTo(2.8, 1.3); ctx.lineTo(4.6, 1.3);
    ctx.stroke();
  } else {
    // Light-sky faceted diamond matching ResourceIcon diamonds
    ctx.fillStyle = '#BAE6FD';
    ctx.beginPath();
    ctx.moveTo(-3.2, -4.0);
    ctx.lineTo(3.2, -4.0);
    ctx.lineTo(5.0, -1.2);
    ctx.lineTo(-5.0, -1.2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.moveTo(-5.0, -1.2);
    ctx.lineTo(5.0, -1.2);
    ctx.lineTo(0, 4.8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#7DD3FC';
    ctx.beginPath();
    ctx.moveTo(-2.2, -1.2);
    ctx.lineTo(2.2, -1.2);
    ctx.lineTo(0, 4.8);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(-3.2, -4.0);
    ctx.lineTo(3.2, -4.0);
    ctx.lineTo(5.0, -1.2);
    ctx.lineTo(0, 4.8);
    ctx.lineTo(-5.0, -1.2);
    ctx.closePath();
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Lightweight Canvas floating resource badge above collector buildings.
 * Strictly avoids ctx.shadowBlur for locked 60 FPS on mobile/Android.
 */
export function drawCollectorResourceBubble(
  ctx: CanvasRenderingContext2D,
  opts: CollectorResourceBubbleOpts
): void {
  const { x, y, radius: r, accent, glyph, resourceKind, pending, isFull, time } = opts;
  const clampedRatio = Math.max(0, Math.min(1, opts.fillRatio));
  const pulse = 0.5 + 0.5 * Math.sin(time * 3.8);
  const scaleFactor = Math.max(0.68, Math.min(1, r / 14.5));

  ctx.save();

  // Calmer layered translucent halo (zero shadowBlur)
  if (isFull) {
    ctx.globalAlpha = 0.09 + pulse * 0.08;
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(x, y, r + 3.4 + pulse * 1.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.16 + pulse * 0.1;
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(x, y, r + 1.6 + pulse * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else {
    ctx.globalAlpha = 0.09;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(x, y, r + 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Translucent dark-tech circular interior
  ctx.fillStyle = isFull ? 'rgba(40, 28, 6, 0.90)' : 'rgba(11, 17, 32, 0.84)';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // Subtle base perimeter track ring
  ctx.strokeStyle = isFull ? 'rgba(250, 204, 21, 0.42)' : 'rgba(148, 163, 184, 0.24)';
  ctx.lineWidth = isFull ? 1.6 : 1.25;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();

  // Circular fill progress arc around perimeter
  if (isFull) {
    ctx.strokeStyle = pulse > 0.5 ? '#FDE047' : '#FACC15';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  } else if (clampedRatio > 0.01) {
    const startAng = -Math.PI / 2;
    const endAng = startAng + Math.PI * 2 * clampedRatio;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x, y, r, startAng, endAng);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  // Scaled crisp vector resource icon
  if (resourceKind) {
    ctx.save();
    ctx.translate(x, y - 2.6 * scaleFactor);
    ctx.scale(scaleFactor, scaleFactor);
    drawCollectorVectorIcon(ctx, resourceKind, 0, 0, isFull ? '#FEF08A' : accent);
    ctx.restore();
  } else if (glyph) {
    ctx.fillStyle = isFull ? '#FEF08A' : accent;
    ctx.font = `700 ${Math.round(10 * scaleFactor)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(glyph, x, y - 2.2 * scaleFactor);
  }

  // Compact legible pending amount label
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const amountText =
    pending >= 10000
      ? `+${(pending / 1000).toFixed(1)}k`
      : `+${Math.floor(pending)}`;
  ctx.fillStyle = isFull ? '#FFFBEB' : 'rgba(248, 250, 252, 0.92)';
  const fontSize = amountText.length >= 5 ? 7.5 : 8.2;
  ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
  ctx.fillText(amountText, x, y + 5.1 * scaleFactor + 1.0);

  // Sleek compact МАКС pill badge when collector bunker is 100% full
  if (isFull) {
    const pillW = 24;
    const pillH = 9.5;
    const px = x - pillW / 2;
    const py = y - r - pillH * 0.72;
    const grad = ctx.createLinearGradient(px, py, px + pillW, py + pillH);
    grad.addColorStop(0, '#DC2626');
    grad.addColorStop(0.55, '#EA580C');
    grad.addColorStop(1, '#F59E0B');

    ctx.fillStyle = grad;
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.85)';
    ctx.lineWidth = 0.75;
    roundRectPath(ctx, px, py, pillW, pillH, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFFBEB';
    ctx.font = '800 7.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('МАКС', x, py + pillH * 0.54);
  }

  ctx.restore();
}

/**
 * 2.5D sci-fi «Лаборатория Ульт» (2×2): тёмно-титановая платформа, пульсирующий энерго-реактор
 * и вращающаяся голограмма ядра Ульты (строго без ctx.shadowBlur).
 */
function drawUltLab25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  time: number,
  flash: boolean,
  tier: 1 | 2 | 3 = 1,
  level = 1
) {
  const isOmega = level >= 11;
  const accent = isOmega ? '#FDE047' : '#A855F7';
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, accent, flash);
  const cx = fx + fw / 2;
  const cy = fy + fh / 2;
  const pulse = 0.5 + 0.5 * Math.sin(time * 3.8);
  const rw = fw * 0.88;
  const rh = fh * 0.84;

  // Soft ambient bloom (purple -> golden on Omega Lv.11+)
  drawRadialBloom(
    ctx,
    cx,
    cy,
    Math.max(w, h) * 0.52,
    isOmega ? 'rgba(253, 224, 71, 0.42)' : 'rgba(192, 132, 252, 0.36)',
    isOmega ? 'rgba(245, 158, 11, 0.08)' : 'rgba(168, 85, 247, 0.06)',
    0.85
  );

  // Unified 2.5D deck box
  draw25DVolumeBox(
    ctx,
    fx + fw * 0.06,
    fy + fh * 0.08,
    rw,
    rh,
    u * 0.14,
    {
      roofTop: isOmega ? '#4C3B1E' : '#2C2258',
      roofMid: '#171C2E',
      roofBot: '#0B1120',
      wallTop: '#1A1736',
      wallBot: '#090B1A',
      rim: accent,
    },
    flash,
    { radius: 4, ribs: 2, castShadow: true }
  );

  // Four diagonal energy containment pylons
  const pyOffX = rw * 0.34;
  const pyOffY = rh * 0.31;
  const pylons: Array<[number, number]> = [
    [cx - pyOffX, cy - pyOffY],
    [cx + pyOffX, cy - pyOffY],
    [cx - pyOffX, cy + pyOffY],
    [cx + pyOffX, cy + pyOffY],
  ];
  for (const [px, py] of pylons) {
    ctx.save();
    ctx.globalAlpha = 0.3 + pulse * 0.35;
    ctx.strokeStyle = isOmega ? '#FDE047' : '#38BDF8';
    ctx.lineWidth = Math.max(1.2, u * 0.04);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(cx, cy - u * 0.03);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(px, py, u * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(1, u * 0.03);
    ctx.stroke();
    ctx.fillStyle = isOmega ? '#FEF08A' : '#E9D5FF';
    ctx.beginPath();
    ctx.arc(px, py, u * 0.045, 0, Math.PI * 2);
    ctx.fill();
  }

  // Central pulsing reactor containment ring (+ extra outer ring on Tier 2/3)
  const coreY = cy - u * 0.03;
  const ringR = Math.min(rw, rh) * 0.27;
  ctx.fillStyle = '#090D1A';
  ctx.beginPath();
  ctx.arc(cx, coreY, ringR * 1.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = isOmega ? '#FDE047' : '#C084FC';
  ctx.lineWidth = Math.max(1.6, u * 0.055);
  ctx.beginPath();
  ctx.arc(cx, coreY, ringR, 0, Math.PI * 2);
  ctx.stroke();

  // Rotating dashed inner ring(s)
  ctx.save();
  ctx.translate(cx, coreY);
  ctx.rotate(time * (1.6 + tier * 0.4));
  ctx.strokeStyle = isOmega ? '#F59E0B' : '#38BDF8';
  ctx.lineWidth = Math.max(1.2, u * 0.04);
  for (let k = 0; k < (tier >= 2 ? 4 : 3); k++) {
    const a = (k * Math.PI * 2) / (tier >= 2 ? 4 : 3);
    ctx.beginPath();
    ctx.arc(0, 0, ringR * 0.72, a, a + 0.95);
    ctx.stroke();
  }

  // Floating rotating Ultimate Core Hologram Prism
  ctx.rotate(-time * 2.8);
  const prismR = ringR * (0.46 + pulse * 0.08);
  ctx.fillStyle = isOmega ? 'rgba(253, 224, 71, 0.9)' : 'rgba(232, 121, 249, 0.85)';
  ctx.beginPath();
  ctx.moveTo(0, -prismR);
  ctx.lineTo(prismR * 0.78, 0);
  ctx.lineTo(0, prismR);
  ctx.lineTo(-prismR * 0.78, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#FEF9C3';
  ctx.lineWidth = Math.max(1, u * 0.032);
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(0, 0, prismR * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}


