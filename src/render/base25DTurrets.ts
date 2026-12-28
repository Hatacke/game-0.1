import {
  draw25DCylinder,
  draw25DFoundation,
  draw25DOctagonPedestal,
  draw25DVolumeBox,
  drawAviationBeacon,
  drawRadialBloom,
  roundRectPath,
} from './base25DPrimitives';

export function drawPulseTurret25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  tier: 1 | 2 | 3,
  aimAngle: number,
  flash: boolean,
  muzzleFlash = 0,
  specId?: 'a' | 'b'
) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const accent = tier === 3 ? '#FDE047' : tier === 2 ? '#38BDF8' : '#22D3EE';
  const ped = draw25DOctagonPedestal(ctx, cx, cy, u * 0.42, u * 0.16, accent, flash, 8);
  const ty = ped.topCy;

  ctx.save();
  ctx.translate(cx, ty);
  ctx.rotate(aimAngle);
  const recoil = muzzleFlash > 0 ? Math.min(1, muzzleFlash * 6) * u * 0.075 : 0;

  // Spec A or Tier 3: 3-4 barrel Vulcan rotary cluster; Spec B: elongated dark armor-piercing barrels
  const isVulcan = specId === 'a' || (specId !== 'b' && tier >= 3);
  const isPiercer = specId === 'b';
  const bLen = u * (isPiercer ? 0.56 : 0.48);
  const bThick = Math.max(2.2, u * (isVulcan ? 0.066 : 0.092));
  const offsets = isVulcan
    ? [-u * 0.13, -u * 0.044, u * 0.044, u * 0.13]
    : [-u * 0.082 - bThick * 0.5, u * 0.082 + bThick * 0.5];

  for (const oy of offsets) {
    ctx.fillStyle = isPiercer ? '#334155' : '#F1F5F9';
    ctx.strokeStyle = isPiercer ? '#94A3B8' : '#0F172A';
    ctx.lineWidth = 0.85;
    ctx.fillRect(-recoil, oy - bThick / 2, bLen, bThick);
    ctx.strokeRect(-recoil, oy - bThick / 2, bLen, bThick);
    ctx.fillStyle = isPiercer ? '#38BDF8' : '#F43F5E';
    ctx.fillRect(bLen - u * 0.09 - recoil, oy - bThick / 2, u * 0.09, bThick);
  }

  // Titanium cooling sleeves / Tier 2+ armor shroud
  ctx.fillStyle = tier >= 2 ? '#94A3B8' : '#64748B';
  ctx.fillRect(u * 0.12 - recoil, -u * 0.17, u * 0.14, u * 0.34);

  if (muzzleFlash > 0.01) {
    drawRadialBloom(ctx, bLen + u * 0.04, 0, u * 0.34, 'rgba(254,249,195,0.95)', 'rgba(251,113,133,0.55)', Math.min(1, muzzleFlash * 7));
  }

  // Breech housing with Tier 2/3 golden trim
  ctx.fillStyle = flash ? '#FFFFFF' : '#64748B';
  ctx.strokeStyle = tier >= 3 ? '#FDE047' : '#CBD5E1';
  ctx.lineWidth = tier >= 2 ? 1.4 : 1.15;
  roundRectPath(ctx, -u * 0.22, -u * 0.19, u * 0.36, u * 0.38, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#1E293B';
  roundRectPath(ctx, -u * 0.18, -u * 0.12, u * 0.24, u * 0.24, 2.5);
  ctx.fill();

  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(-u * 0.05, 0, u * 0.068, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawPlasmaMortar25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  aimAngle: number,
  time: number,
  flash: boolean,
  muzzleFlash = 0,
  tier: 1 | 2 | 3 = 1
) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const ped = draw25DOctagonPedestal(ctx, cx, cy, u * 0.44, u * 0.18, tier >= 3 ? '#FDE047' : '#F97316', flash, 8);
  const ty = ped.topCy;

  ctx.save();
  ctx.translate(cx, ty);
  ctx.rotate(aimAngle);
  const recoil = muzzleFlash > 0 ? Math.min(1, muzzleFlash * 5) * u * 0.09 : 0;

  // Tier 2/3 flanking blast shields
  if (tier >= 2) {
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = tier >= 3 ? '#FDE047' : '#FDBA74';
    ctx.lineWidth = 1;
    ctx.fillRect(-u * 0.14 - recoil, -u * 0.26, u * 0.32, u * 0.08);
    ctx.strokeRect(-u * 0.14 - recoil, -u * 0.26, u * 0.32, u * 0.08);
    ctx.fillRect(-u * 0.14 - recoil, u * 0.18, u * 0.32, u * 0.08);
    ctx.strokeRect(-u * 0.14 - recoil, u * 0.18, u * 0.32, u * 0.08);
  }

  // Heavy titanium siege mortar cradle & orange thermal barrel
  ctx.fillStyle = flash ? '#FFFFFF' : '#4F637D';
  ctx.strokeStyle = tier >= 3 ? '#FDE047' : '#FDBA74';
  ctx.lineWidth = 1.25;
  roundRectPath(ctx, -u * 0.2 - recoil, -u * 0.18, u * (tier >= 3 ? 0.58 : 0.54), u * 0.36, 4);
  ctx.fill();
  ctx.stroke();

  // Barrel reinforcing collar
  ctx.fillStyle = '#EA580C';
  ctx.fillRect(u * 0.08 - recoil, -u * 0.2, u * 0.12, u * 0.4);

  // Glowing molten plasma bore
  const pulse = 0.78 + Math.sin(time * 5.8) * 0.22;
  ctx.fillStyle = `rgba(251, 146, 60, ${pulse})`;
  ctx.beginPath();
  ctx.ellipse(u * (tier >= 3 ? 0.37 : 0.33) - recoil, 0, u * 0.068, u * 0.125, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.arc(-u * 0.04 - recoil, 0, u * 0.105, 0, Math.PI * 2);
  ctx.fill();

  if (muzzleFlash > 0.01) {
    drawRadialBloom(ctx, u * 0.4, 0, u * 0.42, 'rgba(254,249,195,0.95)', 'rgba(249,115,22,0.6)', Math.min(1, muzzleFlash * 5.5));
  }
  ctx.restore();
}

export function drawLaserTower25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  aimAngle: number,
  time: number,
  flash: boolean,
  muzzleFlash = 0,
  tier: 1 | 2 | 3 = 1,
  specId?: 'a' | 'b'
) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const ped = draw25DOctagonPedestal(ctx, cx, cy, u * 0.4, u * 0.17, '#E879F9', flash, 6);
  const ty = ped.topCy;

  // Rotating crystalline capacitor ring (unified magenta #E879F9)
  ctx.save();
  ctx.translate(cx, ty);
  ctx.rotate(-time * 1.1);
  ctx.strokeStyle = tier >= 3 ? 'rgba(253, 224, 71, 0.8)' : 'rgba(232, 121, 249, 0.7)';
  ctx.lineWidth = 1.3;
  ctx.setLineDash([u * 0.13, u * 0.08]);
  ctx.beginPath();
  ctx.arc(0, 0, u * 0.27, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Aimed prismatic laser emitter head (unified magenta #E879F9 + Tier 2/3 focusing lenses)
  ctx.save();
  ctx.translate(cx, ty);
  ctx.rotate(aimAngle);
  ctx.fillStyle = flash ? '#FFFFFF' : specId === 'b' ? '#A855F7' : '#D946EF';
  ctx.strokeStyle = tier >= 3 ? '#FDE047' : '#F5D0FE';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(u * 0.46, 0);
  ctx.lineTo(u * 0.06, -u * 0.14);
  ctx.lineTo(-u * 0.18, 0);
  ctx.lineTo(u * 0.06, u * 0.14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (tier >= 2) {
    // Side focusing prisms
    ctx.fillStyle = '#F5D0FE';
    ctx.fillRect(u * 0.14, -u * 0.19, u * 0.12, u * 0.05);
    ctx.fillRect(u * 0.14, u * 0.14, u * 0.12, u * 0.05);
  }
  if (specId === 'a') {
    // Spec A: twin split crystal tips
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(u * 0.28, -u * 0.12, u * 0.14, u * 0.04);
    ctx.fillRect(u * 0.28, u * 0.08, u * 0.14, u * 0.04);
  }

  // Focusing crystal lens tip
  ctx.fillStyle = muzzleFlash > 0.01 ? '#FFFFFF' : '#F5D0FE';
  ctx.beginPath();
  ctx.arc(u * 0.41, 0, u * (muzzleFlash > 0.01 ? 0.11 : 0.068), 0, Math.PI * 2);
  ctx.fill();
  if (muzzleFlash > 0.01) {
    drawRadialBloom(ctx, u * 0.42, 0, u * 0.34, 'rgba(255,255,255,0.95)', 'rgba(232,121,249,0.65)', Math.min(1, muzzleFlash * 6));
  }
  ctx.restore();

  ctx.fillStyle = 'rgba(232, 121, 249, 0.72)';
  ctx.beginPath();
  ctx.arc(cx, ty, u * 0.09, 0, Math.PI * 2);
  ctx.fill();
}

export function drawCryoTower25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  time: number,
  flash: boolean,
  muzzleFlash = 0,
  tier: 1 | 2 | 3 = 1
) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const ped = draw25DOctagonPedestal(ctx, cx, cy, u * 0.41, u * 0.16, tier >= 3 ? '#BAE6FD' : '#38BDF8', flash, 8);
  const ty = ped.topCy;

  // Rotating cryo cooling fins
  ctx.save();
  ctx.translate(cx, ty);
  ctx.rotate(-time * 1.15);
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.78)';
  ctx.lineWidth = 1.6;
  const finCount = tier >= 2 ? 6 : 4;
  for (let i = 0; i < finCount; i++) {
    const a = ((Math.PI * 2) / finCount) * i;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * u * 0.14, Math.sin(a) * u * 0.14);
    ctx.lineTo(Math.cos(a) * u * 0.34, Math.sin(a) * u * 0.34);
    ctx.stroke();
  }
  ctx.restore();

  if (muzzleFlash > 0.01) {
    drawRadialBloom(ctx, cx, ty, u * 0.48, 'rgba(224,242,254,0.9)', 'rgba(56,189,248,0.4)', Math.min(1, muzzleFlash * 5));
  }

  // Tall elevated cryo condenser prism
  const spire = draw25DCylinder(
    ctx,
    cx,
    ty - u * 0.04,
    u * 0.15,
    u * 0.12,
    u * (tier >= 3 ? 0.25 : 0.22),
    {
      wallLeft: '#0284C7',
      wallMid: '#7DD3FC',
      wallRight: '#0369A1',
      topLight: '#E0F2FE',
      topDark: '#38BDF8',
      rim: tier >= 3 ? '#FDE047' : '#F0F9FF',
    },
    flash
  );

  // Orbiting frost shards (+ outer frost crown on Tier 2/3)
  const shardCount = tier >= 2 ? 5 : 3;
  for (let i = 0; i < shardCount; i++) {
    const a = time * 2.5 + (i * Math.PI * 2) / shardCount;
    ctx.fillStyle = '#BAE6FD';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * u * 0.28, spire.topY + Math.sin(a) * u * 0.16, u * 0.046, 0, Math.PI * 2);
    ctx.fill();
  }
  if (tier >= 3) {
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(cx, spire.topY, u * 0.33, u * 0.19, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function drawTeslaCoil25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  time: number,
  flash: boolean,
  muzzleFlash = 0,
  tier: 1 | 2 | 3 = 1
) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const ped = draw25DOctagonPedestal(ctx, cx, cy, u * 0.41, u * 0.16, tier >= 3 ? '#FDE047' : '#22D3EE', flash, 8);
  const ty = ped.topCy;

  // Stacked 2.5D copper coil spire
  const coil = draw25DCylinder(
    ctx,
    cx,
    ty - u * 0.05,
    u * 0.18,
    u * 0.14,
    u * (tier >= 3 ? 0.27 : 0.24),
    {
      wallLeft: '#78350F',
      wallMid: '#F59E0B',
      wallRight: '#451A03',
      topLight: '#94A3B8',
      topDark: '#334155',
      rim: '#38BDF8',
    },
    flash
  );

  // Copper winding rings (+2nd upper torus ring on Tier 3)
  ctx.strokeStyle = '#FCD34D';
  ctx.lineWidth = 1.25;
  const ringCount = tier >= 2 ? 4 : 3;
  for (let i = 0; i < ringCount; i++) {
    const ry = coil.topY + u * (0.05 + i * 0.052);
    ctx.beginPath();
    ctx.ellipse(cx, ry, u * 0.2, u * 0.09, 0, 0, Math.PI);
    ctx.stroke();
  }
  if (tier >= 3) {
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(cx, coil.topY - u * 0.02, u * 0.26, u * 0.12, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Polished steel high-voltage terminal sphere on top
  const sphereY = coil.topY - u * 0.06;
  if (muzzleFlash > 0.01) {
    drawRadialBloom(ctx, cx, sphereY, u * 0.42, 'rgba(224,242,254,0.85)', 'rgba(56,189,248,0.28)', Math.min(1, muzzleFlash * 6));
  }
  ctx.fillStyle = flash ? '#FFFFFF' : '#E0F2FE';
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(cx, sphereY, u * 0.105, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Animated crackling high-voltage lightning arcs
  const arcCount = tier >= 3 ? 3 : 2;
  for (let b = 0; b < arcCount; b++) {
    const a = time * 7.2 + (b * Math.PI * 2) / arcCount;
    ctx.strokeStyle = b === 0 ? '#38BDF8' : '#A5F3FC';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(cx, sphereY);
    ctx.lineTo(cx + Math.cos(a) * u * 0.17, sphereY + Math.sin(a) * u * 0.14);
    ctx.lineTo(cx + Math.cos(a + 0.5) * u * 0.34, sphereY + Math.sin(a + 0.5) * u * 0.25);
    ctx.stroke();
  }
}

export function drawRailTower25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  aimAngle: number,
  time: number,
  flash: boolean,
  muzzleFlash = 0,
  tier: 1 | 2 | 3 = 1
) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const ped = draw25DOctagonPedestal(ctx, cx, cy, u * 0.43, u * 0.17, tier >= 3 ? '#FDE047' : '#60A5FA', flash, 8);
  const ty = ped.topCy;

  ctx.save();
  ctx.translate(cx, ty);
  ctx.rotate(aimAngle);
  const recoil = muzzleFlash > 0 ? Math.min(1, muzzleFlash * 6) * u * 0.08 : 0;

  // Heavy cool titanium counterweight breech housing
  ctx.fillStyle = flash ? '#FFFFFF' : '#526782';
  ctx.strokeStyle = tier >= 3 ? '#FDE047' : '#93C5FD';
  ctx.lineWidth = 1.2;
  roundRectPath(ctx, -u * 0.26 - recoil, -u * 0.18, u * 0.36, u * 0.36, 3.5);
  ctx.fill();
  ctx.stroke();

  // Long twin bright titanium electromagnetic accelerator rails
  const rLen = u * (tier >= 3 ? 0.6 : 0.56);
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(-recoil, -u * 0.115, rLen, u * 0.068);
  ctx.fillRect(-recoil, u * 0.047, rLen, u * 0.068);

  // Vivid electric sky-blue magnetic coils along channel (3 -> 4 -> 5 coils by tier)
  const charge = 0.78 + Math.sin(time * 7) * 0.22;
  const coilCount = tier >= 3 ? 5 : tier >= 2 ? 4 : 3;
  ctx.fillStyle = `rgba(56, 189, 248, ${charge})`;
  for (let c = 0; c < coilCount; c++) {
    ctx.fillRect(u * (0.08 + c * (0.44 / coilCount)) - recoil, -u * 0.05, u * 0.06, u * 0.1);
  }

  if (muzzleFlash > 0.01) {
    drawRadialBloom(ctx, rLen + u * 0.04, 0, u * 0.38, 'rgba(239,246,255,0.95)', 'rgba(59,130,246,0.65)', Math.min(1, muzzleFlash * 7));
  }
  ctx.restore();
}

export function drawFlameBunker25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  aimAngle: number,
  time: number,
  flash: boolean,
  muzzleFlash = 0,
  tier: 1 | 2 | 3 = 1
) {
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, '#FB923C', flash);

  // Heavy armored titanium pillbox with warm crimson-orange trim
  const bunker = draw25DVolumeBox(
    ctx,
    fx + fw * 0.08,
    fy + fh * 0.14,
    fw * 0.84,
    fh * 0.74,
    u * 0.17,
    {
      roofTop: '#5E728C',
      roofMid: '#43556E',
      roofBot: '#29374A',
      wallTop: '#2E3C50',
      wallBot: '#131C2B',
      rim: tier >= 3 ? '#FDE047' : '#FB923C',
    },
    flash,
    { radius: 5, ribs: 3, castShadow: true }
  );

  // 2 (or 3 on Tier 2+) orange fuel canisters mounted on west roof edge
  const tankFracs = tier >= 2 ? [0.2, 0.5, 0.8] : [0.24, 0.72];
  for (const frac of tankFracs) {
    draw25DCylinder(
      ctx,
      bunker.rx + bunker.rw * 0.2,
      bunker.ry + bunker.rh * frac,
      u * 0.08,
      u * 0.06,
      u * 0.12,
      {
        wallLeft: '#7C2D12',
        wallMid: '#FB923C',
        wallRight: '#431407',
        topLight: '#FDBA74',
        topDark: '#C2410C',
        rim: tier >= 3 ? '#FDE047' : '#FED7AA',
      },
      flash
    );
  }

  // Rotating wide flamethrower cupola & nozzle (+ armor blast shield on Tier 2/3)
  const cx = bunker.rx + bunker.rw * 0.56;
  const cy = bunker.ry + bunker.rh * 0.5;
  ctx.fillStyle = flash ? '#FFFFFF' : '#334155';
  ctx.strokeStyle = tier >= 3 ? '#FDE047' : '#FB923C';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(cx, cy, u * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(aimAngle);
  if (tier >= 2) {
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#FDBA74';
    ctx.lineWidth = 1;
    ctx.fillRect(u * 0.08, -u * 0.17, u * 0.08, u * 0.34);
    ctx.strokeRect(u * 0.08, -u * 0.17, u * 0.08, u * 0.34);
  }
  ctx.fillStyle = '#1E293B';
  ctx.strokeStyle = '#FDBA74';
  ctx.lineWidth = 1;
  roundRectPath(ctx, 0, -u * 0.09, u * 0.36, u * 0.18, 2.5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#9A3412';
  ctx.fillRect(u * 0.3, -u * 0.12, u * 0.075, u * 0.24);
  const pilot = 0.75 + Math.sin(time * 12) * 0.22;
  ctx.fillStyle = `rgba(251, 146, 60, ${pilot})`;
  ctx.beginPath();
  ctx.arc(u * 0.42, 0, u * (muzzleFlash > 0.02 ? 0.13 : 0.055), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawInfernoEmitter25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  aimAngle: number,
  time: number,
  flash: boolean,
  muzzleFlash = 0,
  tier: 1 | 2 | 3 = 1
) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  // Distinct crimson-red #EF4444 palette (clearly separated from orange mortar_battery)
  const ped = draw25DOctagonPedestal(ctx, cx, cy, u * 0.43, u * 0.18, '#EF4444', flash, 6);
  const ty = ped.topCy;

  // 4 (or 6 on Tier 2+) angled crimson thermal radiator fins
  const finCount = tier >= 2 ? 6 : 4;
  for (let i = 0; i < finCount; i++) {
    const a = ((Math.PI * 2) / finCount) * i + Math.PI / 4;
    ctx.save();
    ctx.translate(cx, ty);
    ctx.rotate(a);
    ctx.fillStyle = tier >= 3 ? '#F43F5E' : '#DC2626';
    ctx.fillRect(u * 0.16, -u * 0.04, u * 0.21, u * 0.08);
    ctx.restore();
  }

  // Aimed crimson thermal focus lens turret
  ctx.save();
  ctx.translate(cx, ty);
  ctx.rotate(aimAngle);
  ctx.fillStyle = '#2A0A12';
  ctx.strokeStyle = tier >= 3 ? '#FDE047' : '#FCA5A5';
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(u * 0.44, 0);
  ctx.lineTo(u * 0.08, -u * 0.15);
  ctx.lineTo(-u * 0.14, -u * 0.1);
  ctx.lineTo(-u * 0.14, u * 0.1);
  ctx.lineTo(u * 0.08, u * 0.15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  const glow = 0.78 + Math.sin(time * 9) * 0.22;
  if (muzzleFlash > 0.01) {
    drawRadialBloom(ctx, cx, ty, u * 0.42, 'rgba(254,202,202,0.9)', 'rgba(239,68,68,0.45)', glow);
  } else {
    ctx.fillStyle = `rgba(239, 68, 68, ${(0.45 * glow).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(cx, ty, u * 0.15, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#FECACA';
  ctx.beginPath();
  ctx.arc(cx, ty, u * 0.095, 0, Math.PI * 2);
  ctx.fill();
}

export function drawOverclockTower25D(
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
  const cx = x + w / 2;
  const cy = y + h / 2;
  const ped = draw25DOctagonPedestal(ctx, cx, cy, u * 0.4, u * 0.16, '#FACC15', flash, 8);
  const ty = ped.topCy;

  // Pulsing concentric boost wave
  const wavePhase = (time * 0.85) % 1;
  ctx.strokeStyle = `rgba(250, 204, 21, ${(1 - wavePhase) * 0.8})`;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, ty, u * (0.14 + wavePhase * 0.24), 0, Math.PI * 2);
  ctx.stroke();

  // Tall golden harmonic resonator cylinder
  const spire = draw25DCylinder(
    ctx,
    cx,
    ty - u * 0.05,
    u * 0.13,
    u * 0.1,
    u * (tier >= 3 ? 0.25 : 0.22),
    {
      wallLeft: '#713F12',
      wallMid: '#FACC15',
      wallRight: '#422006',
      topLight: '#FEF08A',
      topDark: '#CA8A04',
      rim: '#FEF9C3',
    },
    flash
  );

  // 3 (or 4 on Tier 3) rotating cyan harmonic nodes + golden crown ring
  const nodeCount = tier >= 3 ? 4 : 3;
  for (let i = 0; i < nodeCount; i++) {
    const a = time * (2.1 + tier * 0.35) + (i * Math.PI * 2) / nodeCount;
    ctx.fillStyle = tier >= 3 && i % 2 === 0 ? '#FDE047' : '#22D3EE';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * u * 0.25, spire.topY + Math.sin(a) * u * 0.16, u * 0.048, 0, Math.PI * 2);
    ctx.fill();
  }
  if (tier >= 2) {
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(cx, spire.topY, u * 0.28, u * 0.17, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function drawDomeGenerator25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  tier: 1 | 2 | 3,
  time: number,
  specId: 'a' | 'b' | undefined,
  flash: boolean
) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const accent = specId === 'a' ? '#FACC15' : '#38BDF8';
  const ped = draw25DOctagonPedestal(ctx, cx, cy, u * 0.4, u * 0.16, accent, flash, 8);
  const ty = ped.topCy;

  const pulse = 0.72 + Math.sin(time * 3.8) * 0.25;
  ctx.fillStyle = `rgba(76, 139, 174, ${(0.28 * pulse).toFixed(2)})`;
  ctx.beginPath();
  ctx.arc(cx, ty, u * 0.24, 0, Math.PI * 2);
  ctx.fill();

  // 3 (or 4 on Tier 3) orbiting shield emitter pylons
  const pylonCount = tier >= 3 ? 4 : 3;
  for (let i = 0; i < pylonCount; i++) {
    const a = time * (tier >= 2 ? 0.95 : 0.48) + (i * Math.PI * 2) / pylonCount;
    ctx.fillStyle = '#E0F2FE';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * u * 0.27, ty + Math.sin(a) * u * 0.22, u * 0.062, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Tier 3 translucent protective hemisphere arc
  if (tier >= 3) {
    ctx.strokeStyle = `${accent}AA`;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(cx, ty, u * 0.33, Math.PI, Math.PI * 2);
    ctx.stroke();
  }

  // Central translucent shield orb
  ctx.fillStyle = flash ? '#FFFFFF' : '#7DD3FC';
  ctx.beginPath();
  ctx.arc(cx, ty - u * 0.03, u * 0.135, 0, Math.PI * 2);
  ctx.fill();
}

export function drawRadar25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  isEarlyWarning: boolean,
  time: number,
  flash: boolean,
  tier: 1 | 2 | 3 = 1
) {
  const cx = x + w / 2;
  const cy = y + h / 2;

  if (!isEarlyWarning) {
    // Simplified ultra-crisp 1×1 radar_array (#14B8A6): round pad + large rotating dish (no tiny windows/beacons)
    const accent = '#14B8A6';
    const ped = draw25DOctagonPedestal(ctx, cx, cy, u * 0.43, u * 0.14, tier >= 3 ? '#FDE047' : accent, flash, 8);
    const ty = ped.topCy;
    ctx.save();
    ctx.translate(cx, ty);
    ctx.rotate(time * (1.5 + tier * 0.3));
    ctx.fillStyle = 'rgba(20, 184, 166, 0.24)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, u * 0.4, -0.5, 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = flash ? '#FFFFFF' : '#E2E8F0';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(-u * 0.04, 0, u * 0.25, -Math.PI * 0.62, Math.PI * 0.62, true);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = tier >= 2 ? '#5EEAD4' : accent;
    ctx.beginPath();
    ctx.arc(u * 0.2, 0, u * 0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Unique 2×2 early_warning_radar (#2DD4BF): twin phased dishes + tactical dome
  const accent = '#2DD4BF';
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, accent, flash);
  const bunker = draw25DVolumeBox(
    ctx,
    fx + fw * 0.08,
    fy + fh * 0.12,
    fw * 0.84,
    fh * 0.76,
    u * 0.18,
    {
      roofTop: '#356975',
      roofMid: '#244C57',
      roofBot: '#15313B',
      wallTop: '#1A3B47',
      wallBot: '#0B1B24',
      rim: tier >= 3 ? '#FDE047' : accent,
    },
    flash,
    { radius: 4, ribs: 3, castShadow: true }
  );

  // Central green-teal tactical dome
  const bcx = bunker.rx + bunker.rw * 0.5;
  const bcy = bunker.ry + bunker.rh * 0.5;
  ctx.fillStyle = '#0B232B';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(bcx, bcy, u * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Twin rotating phased radar dishes on West & East wings
  for (const [ox, dir] of [
    [-bunker.rw * 0.28, 1],
    [bunker.rw * 0.28, -1.2],
  ] as const) {
    ctx.save();
    ctx.translate(bcx + ox, bcy);
    ctx.rotate(time * 2.0 * dir);
    ctx.fillStyle = 'rgba(45, 212, 191, 0.24)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, u * 0.24, -0.48, 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = flash ? '#FFFFFF' : '#E2E8F0';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.05;
    roundRectPath(ctx, -u * 0.045, -u * 0.17, u * 0.09, u * 0.34, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  drawAviationBeacon(ctx, bunker.rx + 4, bunker.ry + 4, 1.5, accent, time, 0);
  if (tier >= 2) {
    drawAviationBeacon(ctx, bunker.rx + bunker.rw - 4, bunker.ry + bunker.rh - 4, 1.5, '#FDE047', time, 2);
  }
}
