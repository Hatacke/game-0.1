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
  muzzleFlash = 0
) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const accent = tier === 3 ? '#38BDF8' : '#22D3EE';
  const ped = draw25DOctagonPedestal(ctx, cx, cy, u * 0.42, u * 0.16, accent, flash, 8);
  const ty = ped.topCy;

  ctx.save();
  ctx.translate(cx, ty);
  ctx.rotate(aimAngle);
  const recoil = muzzleFlash > 0 ? Math.min(1, muzzleFlash * 6) * u * 0.075 : 0;

  // Heavy twin autocannon barrels with titanium sheen & crisp crimson-cyan indicators
  const bLen = u * 0.48;
  const bThick = Math.max(2.6, u * 0.092);
  const bGap = u * 0.082;
  ctx.fillStyle = '#F1F5F9';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 0.85;
  ctx.fillRect(-recoil, -bGap - bThick, bLen, bThick);
  ctx.strokeRect(-recoil, -bGap - bThick, bLen, bThick);
  ctx.fillRect(-recoil, bGap, bLen, bThick);
  ctx.strokeRect(-recoil, bGap, bLen, bThick);

  // Titanium cooling sleeves & bright crimson-red muzzle brakes
  ctx.fillStyle = '#64748B';
  ctx.fillRect(u * 0.14 - recoil, -bGap - bThick - 0.8, u * 0.16, bThick + 1.6);
  ctx.fillRect(u * 0.14 - recoil, bGap - 0.8, u * 0.16, bThick + 1.6);
  ctx.fillStyle = '#F43F5E';
  ctx.fillRect(bLen - u * 0.095 - recoil, -bGap - bThick, u * 0.095, bThick);
  ctx.fillRect(bLen - u * 0.095 - recoil, bGap, u * 0.095, bThick);

  if (muzzleFlash > 0.01) {
    drawRadialBloom(ctx, bLen + u * 0.04, 0, u * 0.34, 'rgba(254,249,195,0.95)', 'rgba(251,113,133,0.55)', Math.min(1, muzzleFlash * 7));
  }

  // Brighter cool titanium breech housing with crisp top specular
  ctx.fillStyle = flash ? '#FFFFFF' : '#64748B';
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.15;
  roundRectPath(ctx, -u * 0.22, -u * 0.19, u * 0.36, u * 0.38, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#1E293B';
  roundRectPath(ctx, -u * 0.18, -u * 0.12, u * 0.24, u * 0.24, 2.5);
  ctx.fill();

  ctx.fillStyle = '#38BDF8';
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
  muzzleFlash = 0
) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const ped = draw25DOctagonPedestal(ctx, cx, cy, u * 0.44, u * 0.18, '#F97316', flash, 8);
  const ty = ped.topCy;

  ctx.save();
  ctx.translate(cx, ty);
  ctx.rotate(aimAngle);
  const recoil = muzzleFlash > 0 ? Math.min(1, muzzleFlash * 5) * u * 0.09 : 0;

  // Heavy titanium siege mortar cradle & crimson-orange thermal barrel
  ctx.fillStyle = flash ? '#FFFFFF' : '#4F637D';
  ctx.strokeStyle = '#FDBA74';
  ctx.lineWidth = 1.25;
  roundRectPath(ctx, -u * 0.2 - recoil, -u * 0.18, u * 0.54, u * 0.36, 4);
  ctx.fill();
  ctx.stroke();

  // Crimson-orange barrel reinforcing collar
  ctx.fillStyle = '#EA580C';
  ctx.fillRect(u * 0.08 - recoil, -u * 0.2, u * 0.12, u * 0.4);

  // Glowing molten plasma bore
  const pulse = 0.78 + Math.sin(time * 5.8) * 0.22;
  ctx.fillStyle = `rgba(251, 146, 60, ${pulse})`;
  ctx.beginPath();
  ctx.ellipse(u * 0.33 - recoil, 0, u * 0.068, u * 0.125, 0, 0, Math.PI * 2);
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
  muzzleFlash = 0
) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const ped = draw25DOctagonPedestal(ctx, cx, cy, u * 0.4, u * 0.17, '#E879F9', flash, 6);
  const ty = ped.topCy;

  // Rotating crystalline capacitor ring
  ctx.save();
  ctx.translate(cx, ty);
  ctx.rotate(-time * 1.1);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.6)';
  ctx.lineWidth = 1.25;
  ctx.setLineDash([u * 0.13, u * 0.08]);
  ctx.beginPath();
  ctx.arc(0, 0, u * 0.27, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Aimed prismatic laser emitter head
  ctx.save();
  ctx.translate(cx, ty);
  ctx.rotate(aimAngle);
  ctx.fillStyle = flash ? '#FFFFFF' : '#0EA5E9';
  ctx.strokeStyle = '#F5D0FE';
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(u * 0.45, 0);
  ctx.lineTo(u * 0.06, -u * 0.14);
  ctx.lineTo(-u * 0.18, 0);
  ctx.lineTo(u * 0.06, u * 0.14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Focusing crystal lens tip
  ctx.fillStyle = muzzleFlash > 0.01 ? '#FFFFFF' : '#F5D0FE';
  ctx.beginPath();
  ctx.arc(u * 0.4, 0, u * (muzzleFlash > 0.01 ? 0.11 : 0.068), 0, Math.PI * 2);
  ctx.fill();
  if (muzzleFlash > 0.01) {
    drawRadialBloom(ctx, u * 0.42, 0, u * 0.34, 'rgba(255,255,255,0.95)', 'rgba(232,121,249,0.6)', Math.min(1, muzzleFlash * 6));
  }
  ctx.restore();

  // Subdued central focusing prism (no giant idle neon bloom)
  ctx.fillStyle = 'rgba(192, 132, 252, 0.55)';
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
  muzzleFlash = 0
) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const ped = draw25DOctagonPedestal(ctx, cx, cy, u * 0.41, u * 0.16, '#38BDF8', flash, 8);
  const ty = ped.topCy;

  // Rotating cryo cooling fins
  ctx.save();
  ctx.translate(cx, ty);
  ctx.rotate(-time * 1.15);
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.72)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI / 2) * i;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * u * 0.14, Math.sin(a) * u * 0.14);
    ctx.lineTo(Math.cos(a) * u * 0.33, Math.sin(a) * u * 0.33);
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
    u * 0.22,
    {
      wallLeft: '#0284C7',
      wallMid: '#7DD3FC',
      wallRight: '#0369A1',
      topLight: '#E0F2FE',
      topDark: '#38BDF8',
      rim: '#F0F9FF',
    },
    flash
  );

  // Orbiting frost shards
  for (let i = 0; i < 3; i++) {
    const a = time * 2.5 + (i * Math.PI * 2) / 3;
    ctx.fillStyle = '#BAE6FD';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * u * 0.28, spire.topY + Math.sin(a) * u * 0.16, u * 0.048, 0, Math.PI * 2);
    ctx.fill();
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
  muzzleFlash = 0
) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const ped = draw25DOctagonPedestal(ctx, cx, cy, u * 0.41, u * 0.16, '#22D3EE', flash, 8);
  const ty = ped.topCy;

  // Stacked 2.5D copper coil spire
  const coil = draw25DCylinder(
    ctx,
    cx,
    ty - u * 0.05,
    u * 0.18,
    u * 0.14,
    u * 0.24,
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

  // Copper winding rings
  ctx.strokeStyle = '#FCD34D';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 3; i++) {
    const ry = coil.topY + u * (0.06 + i * 0.065);
    ctx.beginPath();
    ctx.ellipse(cx, ry, u * 0.19, u * 0.09, 0, 0, Math.PI);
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
  for (let b = 0; b < 2; b++) {
    const a = time * 7.2 + b * Math.PI;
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
  muzzleFlash = 0
) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const ped = draw25DOctagonPedestal(ctx, cx, cy, u * 0.43, u * 0.17, '#60A5FA', flash, 8);
  const ty = ped.topCy;

  ctx.save();
  ctx.translate(cx, ty);
  ctx.rotate(aimAngle);
  const recoil = muzzleFlash > 0 ? Math.min(1, muzzleFlash * 6) * u * 0.08 : 0;

  // Heavy cool titanium counterweight breech housing
  ctx.fillStyle = flash ? '#FFFFFF' : '#526782';
  ctx.strokeStyle = '#93C5FD';
  ctx.lineWidth = 1.15;
  roundRectPath(ctx, -u * 0.26 - recoil, -u * 0.18, u * 0.36, u * 0.36, 3.5);
  ctx.fill();
  ctx.stroke();

  // Long twin bright titanium electromagnetic accelerator rails
  const rLen = u * 0.56;
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(-recoil, -u * 0.115, rLen, u * 0.068);
  ctx.fillRect(-recoil, u * 0.047, rLen, u * 0.068);

  // Vivid electric sky-blue magnetic coils along channel
  const charge = 0.78 + Math.sin(time * 7) * 0.22;
  ctx.fillStyle = `rgba(56, 189, 248, ${charge})`;
  for (let c = 0; c < 3; c++) {
    ctx.fillRect(u * (0.1 + c * 0.14) - recoil, -u * 0.045, u * 0.072, u * 0.09);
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
  muzzleFlash = 0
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
      rim: '#FB923C',
    },
    flash,
    { radius: 5, ribs: 3, castShadow: true }
  );

  // Twin orange fuel canisters mounted on west roof edge
  for (const frac of [0.24, 0.72]) {
    draw25DCylinder(
      ctx,
      bunker.rx + bunker.rw * 0.2,
      bunker.ry + bunker.rh * frac,
      u * 0.085,
      u * 0.065,
      u * 0.12,
      {
        wallLeft: '#7C2D12',
        wallMid: '#FB923C',
        wallRight: '#431407',
        topLight: '#FDBA74',
        topDark: '#C2410C',
        rim: '#FED7AA',
      },
      flash
    );
  }

  // Rotating wide flamethrower cupola & nozzle
  const cx = bunker.rx + bunker.rw * 0.56;
  const cy = bunker.ry + bunker.rh * 0.5;
  ctx.fillStyle = flash ? '#FFFFFF' : '#334155';
  ctx.strokeStyle = '#FB923C';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(cx, cy, u * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(aimAngle);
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
  muzzleFlash = 0
) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const ped = draw25DOctagonPedestal(ctx, cx, cy, u * 0.43, u * 0.18, '#F97316', flash, 6);
  const ty = ped.topCy;

  // 4 Angled thermal radiator fins
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI / 2) * i + Math.PI / 4;
    ctx.save();
    ctx.translate(cx, ty);
    ctx.rotate(a);
    ctx.fillStyle = '#EA580C';
    ctx.fillRect(u * 0.16, -u * 0.04, u * 0.2, u * 0.08);
    ctx.restore();
  }

  // Aimed thermal focus lens turret
  ctx.save();
  ctx.translate(cx, ty);
  ctx.rotate(aimAngle);
  ctx.fillStyle = '#1E293B';
  ctx.strokeStyle = '#FDBA74';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(u * 0.42, 0);
  ctx.lineTo(u * 0.08, -u * 0.14);
  ctx.lineTo(-u * 0.14, -u * 0.1);
  ctx.lineTo(-u * 0.14, u * 0.1);
  ctx.lineTo(u * 0.08, u * 0.14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  const glow = 0.78 + Math.sin(time * 9) * 0.22;
  if (muzzleFlash > 0.01) {
    drawRadialBloom(ctx, cx, ty, u * 0.4, 'rgba(254,240,138,0.85)', 'rgba(239,68,68,0.35)', glow);
  } else {
    ctx.fillStyle = `rgba(217, 119, 6, ${(0.38 * glow).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(cx, ty, u * 0.14, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.arc(cx, ty, u * 0.105, 0, Math.PI * 2);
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
  flash: boolean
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
    u * 0.22,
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

  // 3 rotating cyan harmonic nodes
  for (let i = 0; i < 3; i++) {
    const a = time * 2.1 + (i * Math.PI * 2) / 3;
    ctx.fillStyle = '#22D3EE';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * u * 0.25, spire.topY + Math.sin(a) * u * 0.16, u * 0.048, 0, Math.PI * 2);
    ctx.fill();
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

  // 3 orbiting shield emitter pylons
  for (let i = 0; i < 3; i++) {
    const a = time * (tier >= 2 ? 0.95 : 0.48) + (i * Math.PI * 2) / 3;
    ctx.fillStyle = '#E0F2FE';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * u * 0.27, ty + Math.sin(a) * u * 0.22, u * 0.062, 0, Math.PI * 2);
    ctx.fill();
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
  flash: boolean
) {
  const accent = isEarlyWarning ? '#34D399' : '#38BDF8';
  const { fx, fy, fw, fh } = draw25DFoundation(ctx, x, y, w, h, u, accent, flash);

  const bunker = draw25DVolumeBox(
    ctx,
    fx + fw * 0.1,
    fy + fh * 0.14,
    fw * 0.8,
    fh * 0.74,
    u * 0.18,
    {
      roofTop: '#5B708A',
      roofMid: '#40536B',
      roofBot: '#28364A',
      wallTop: '#2C3B50',
      wallBot: '#121B2B',
      rim: accent,
    },
    flash,
    {
      radius: 4,
      ribs: 2,
      windows: { count: 2, color: isEarlyWarning ? 'rgba(52,211,153,0.9)' : 'rgba(56,189,248,0.9)' },
      castShadow: true,
    }
  );

  const cx = bunker.rx + bunker.rw / 2;
  const cy = bunker.ry + bunker.rh / 2;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(time * (isEarlyWarning ? 2.1 : 1.4));

  // Translucent scanning cone
  ctx.fillStyle = isEarlyWarning ? 'rgba(16, 185, 129, 0.25)' : 'rgba(56, 189, 248, 0.22)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, u * 0.36, -0.48, 0.48);
  ctx.closePath();
  ctx.fill();

  if (isEarlyWarning) {
    ctx.fillStyle = flash ? '#FFFFFF' : '#E2E8F0';
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 1.1;
    roundRectPath(ctx, -u * 0.065, -u * 0.24, u * 0.13, u * 0.48, 3);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = flash ? '#FFFFFF' : '#F8FAFC';
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(-u * 0.04, 0, u * 0.21, -Math.PI * 0.62, Math.PI * 0.62, true);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(u * 0.18, 0, u * 0.05, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  drawAviationBeacon(ctx, bunker.rx + 4, bunker.ry + 4, 1.5, accent, time, 0);
  drawAviationBeacon(ctx, bunker.rx + bunker.rw - 4, bunker.ry + bunker.rh - 4, 1.5, '#F43F5E', time, 2);
}

export function drawSeismicOrInterceptor25D(
  ctx: CanvasRenderingContext2D,
  defId: 'seismic_generator' | 'interceptor_station',
  x: number,
  y: number,
  w: number,
  h: number,
  u: number,
  aimAngle: number,
  time: number,
  flash: boolean,
  muzzleFlash = 0
) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const accent = defId === 'seismic_generator' ? '#FACC15' : '#34D399';
  const ped = draw25DOctagonPedestal(ctx, cx, cy, u * 0.4, u * 0.16, accent, flash, 8);
  const ty = ped.topCy;

  if (defId === 'seismic_generator') {
    const thump = 1 + Math.sin(time * 5) * 0.08;
    ctx.fillStyle = flash ? '#FFFFFF' : '#475569';
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, ty, u * 0.23 * thump, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.save();
    ctx.translate(cx, ty);
    ctx.rotate(aimAngle);
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(0, -u * 0.05, u * 0.38, u * 0.1);
    ctx.fillStyle = muzzleFlash > 0 ? '#FFFFFF' : '#34D399';
    ctx.beginPath();
    ctx.arc(u * 0.38, 0, u * 0.068, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
