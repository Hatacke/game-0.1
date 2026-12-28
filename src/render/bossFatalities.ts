import type { BossDefeatCinematicState } from '../engine/bossDefeatCinematic';
import { drawBossFlagship } from './bossRenderer';

/**
 * Pure Canvas 2D renderer for all 20 unique Boss Fatality Animations.
 * Performance rules:
 * - STRICTLY ZERO `ctx.shadowBlur` anywhere in this module (layered translucent fills/strokes only).
 * - Decoupled from live `enemies` array: reads exclusively from the Boss Snapshot inside `state`.
 */

function drawBossSnapshotSilhouette(
  ctx: CanvasRenderingContext2D,
  state: BossDefeatCinematicState,
  hitFlash: boolean
) {
  drawBossFlagship(ctx, {
    type: state.bossType,
    time: state.elapsed,
    hpRatio: 0.14,
    bossPhase: state.bossPhase,
    omega: state.omega,
    hitFlash,
    slowed: state.animType === 'cryo_shatter',
    coreOpenAmount: 1,
    coreOverchargeActive: state.animType === 'reactor_collapse' || state.animType === 'solar_meltdown',
    sectorPrimary: state.primaryColor || state.sectorPrimary,
  });
}

function drawJaggedLightning(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  segments: number,
  jitter: number,
  seed: number,
  outerColor: string,
  coreColor: string,
  width: number,
  alpha: number
) {
  if (alpha <= 0.01) return;
  const pts: { x: number; y: number }[] = [{ x: x1, y: y1 }];
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const wave = Math.sin(seed * 13.7 + i * 5.3) * 0.65 + Math.cos(seed * 27.1 + i * 9.1) * 0.35;
    const off = wave * jitter * Math.sin(t * Math.PI);
    pts.push({
      x: x1 + dx * t + nx * off,
      y: y1 + dy * t + ny * off,
    });
  }
  pts.push({ x: x2, y: y2 });

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Soft outer glow stroke (zero shadowBlur)
  ctx.globalAlpha = alpha * 0.32;
  ctx.strokeStyle = outerColor;
  ctx.lineWidth = width * 2.8;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();

  // Mid electric stroke
  ctx.globalAlpha = alpha * 0.72;
  ctx.strokeStyle = outerColor;
  ctx.lineWidth = width * 1.45;
  ctx.stroke();

  // Crisp bright white-cyan core
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = coreColor;
  ctx.lineWidth = Math.max(0.8, width * 0.72);
  ctx.stroke();
  ctx.restore();
}

function drawStarFlare(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  color: string,
  alpha: number,
  angle = 0
) {
  if (alpha <= 0.01 || outerR <= 1) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (Math.PI * i) / 4;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function renderBossFatalityCanvas(
  ctx: CanvasRenderingContext2D,
  state: BossDefeatCinematicState,
  worldW: number,
  worldH: number
) {
  if (!Number.isFinite(worldW) || !Number.isFinite(worldH) || worldW <= 0 || worldH <= 0) {
    return;
  }
  if (!Number.isFinite(state.x)) state.x = worldW / 2;
  if (!Number.isFinite(state.y)) state.y = Math.min(180, worldH * 0.28);
  if (!Number.isFinite(state.radius) || state.radius <= 0) state.radius = 46;

  const inHitStop = state.elapsed < state.hitStopDuration;
  const t = Number.isFinite(state.elapsed) ? Math.max(0, state.elapsed) : 0;

  ctx.save();
  try {

  // Subtle dark cinematic radial focus vignette
  const vigAlpha =
    Math.min(0.42, t * 0.9) * Math.max(0.22, 1 - Math.max(0, t - 2.4) * 1.1);
  const vig = ctx.createRadialGradient(
    state.x,
    state.y,
    40,
    worldW / 2,
    worldH / 2,
    worldH * 0.72
  );
  vig.addColorStop(0, 'rgba(2, 6, 23, 0)');
  vig.addColorStop(1, `rgba(2, 6, 23, ${vigAlpha.toFixed(3)})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, worldW, worldH);

  // ==================== 1. CHAIN DETONATION ====================
  if (state.animType === 'chain_detonation') {
    if (!state.climaxTriggered) {
      const p = Math.min(1, t / state.climaxTime);
      const tilt = p * 0.34 * Math.sin(p * 1.9 + 0.5);
      const jitterX = (Math.random() - 0.5) * (2.5 + p * 8);
      const jitterY = (Math.random() - 0.5) * (2 + p * 6);
      ctx.save();
      ctx.translate(state.x + jitterX, state.y + jitterY + p * 12);
      ctx.rotate(tilt);
      drawBossSnapshotSilhouette(ctx, state, inHitStop || Math.sin(t * 38) > 0.72);
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, state.radius * 1.15);
      glow.addColorStop(0, `rgba(254, 240, 138, ${(0.22 + p * 0.55).toFixed(2)})`);
      glow.addColorStop(0.55, `rgba(249, 115, 22, ${(0.12 + p * 0.35).toFixed(2)})`);
      glow.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, state.radius * 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const sb of state.subBlasts) {
      if (!sb.triggered || sb.age >= sb.duration) continue;
      const sp = sb.age / sb.duration;
      const r = sb.radius * (0.4 + sp * 1.25);
      const alpha = 1 - sp;
      const bx = state.x + sb.dx;
      const by = state.y + sb.dy;
      ctx.save();
      ctx.globalAlpha = alpha;
      const grad = ctx.createRadialGradient(bx, by, 1, bx, by, r);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.32, '#FEF08A');
      grad.addColorStop(0.7, '#FB923C');
      grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2 * alpha;
      ctx.beginPath();
      ctx.arc(bx, by, r * 0.9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // ==================== 2. REACTOR COLLAPSE ====================
  else if (state.animType === 'reactor_collapse') {
    if (!state.climaxTriggered) {
      const p = Math.min(1, t / state.climaxTime);
      const compressStart = 0.84;
      const scale =
        p < compressStart
          ? 1 + (p / compressStart) * 0.14
          : Math.max(0.08, 1.14 * (1 - (p - compressStart) / (1 - compressStart)));

      ctx.save();
      for (const strand of state.implosionStrands) {
        const x1 = state.x + Math.cos(strand.angle) * strand.dist;
        const y1 = state.y + Math.sin(strand.angle) * strand.dist;
        const x2 = state.x + Math.cos(strand.angle) * (strand.dist + strand.length);
        const y2 = state.y + Math.sin(strand.angle) * (strand.dist + strand.length);
        const a = Math.min(1, 0.3 + p * 0.7) * Math.min(1, strand.dist / 50);
        ctx.strokeStyle = strand.color;
        ctx.globalAlpha = a;
        ctx.lineWidth = strand.width;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(x1, y1, strand.width * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      const jx = (Math.random() - 0.5) * (3 + p * 7);
      const jy = (Math.random() - 0.5) * (3 + p * 7);
      ctx.save();
      ctx.translate(state.x + jx, state.y + jy);
      ctx.scale(scale, scale);
      drawBossSnapshotSilhouette(ctx, state, inHitStop || p > 0.76);
      ctx.restore();

      const coreR =
        p < compressStart
          ? 12 + (p / compressStart) * (state.radius * 0.95)
          : Math.max(6, state.radius * 1.05 * (1 - (p - compressStart) / (1 - compressStart)));
      ctx.save();
      const coreGrad = ctx.createRadialGradient(state.x, state.y, 2, state.x, state.y, coreR * 1.7);
      coreGrad.addColorStop(0, '#FFFFFF');
      coreGrad.addColorStop(0.32, '#67E8F9');
      coreGrad.addColorStop(0.68, '#A855F7');
      coreGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(state.x, state.y, coreR * 1.7, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#67E8F9';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(state.x, state.y, coreR * 1.15, t * 7, t * 7 + Math.PI * 1.3);
      ctx.stroke();
      ctx.strokeStyle = '#E879F9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(state.x, state.y, coreR * 0.85, -t * 9, -t * 9 + Math.PI * 1.4);
      ctx.stroke();
      ctx.restore();
    } else {
      const post = Math.min(1, (t - state.climaxTime) / 1.15);
      const flareAlpha = Math.max(0, 1 - post);
      ctx.save();
      ctx.globalAlpha = flareAlpha;
      const novaGrad = ctx.createRadialGradient(
        state.x,
        state.y,
        4,
        state.x,
        state.y,
        140 + post * 180
      );
      novaGrad.addColorStop(0, '#FFFFFF');
      novaGrad.addColorStop(0.25, '#67E8F9');
      novaGrad.addColorStop(0.6, 'rgba(192, 132, 252, 0.55)');
      novaGrad.addColorStop(1, 'rgba(192, 132, 252, 0)');
      ctx.fillStyle = novaGrad;
      ctx.beginPath();
      ctx.arc(state.x, state.y, 140 + post * 180, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#CFFAFE';
      ctx.fillRect(0, state.y - 3 * flareAlpha, worldW, 6 * flareAlpha);
      ctx.restore();
    }
  }

  // ==================== 3. RIFT COLLAPSE ====================
  else if (state.animType === 'rift_collapse') {
    const vortexX = state.x;
    const vortexY = state.y + 34;

    if (state.climaxTriggered && !state.vortexSnapTriggered) {
      const vp = Math.min(1, (t - state.climaxTime) / (2.38 - state.climaxTime));
      const openFactor =
        vp < 0.78 ? Math.min(1, Math.max(0.05, vp / 0.25)) : Math.max(0.05, 1 - (vp - 0.78) / 0.22);
      const rx = Math.max(4, 74 * openFactor);
      const ry = Math.max(2, 28 * openFactor);

      ctx.save();
      ctx.translate(vortexX, vortexY);
      const vGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, rx * 1.25);
      vGrad.addColorStop(0, '#020617');
      vGrad.addColorStop(0.45, '#581C87');
      vGrad.addColorStop(0.78, '#D946EF');
      vGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx.fillStyle = vGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 1.25, ry * 1.45, 0, 0, Math.PI * 2);
      ctx.fill();

      for (let ring = 0; ring < 3; ring++) {
        ctx.strokeStyle = ring % 2 === 0 ? '#22D3EE' : '#F0ABFC';
        ctx.lineWidth = 2.2 - ring * 0.4;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.ellipse(
          0,
          0,
          rx * (0.45 + ring * 0.28),
          ry * (0.45 + ring * 0.28),
          Math.sin(t * 4 + ring) * 0.08,
          t * (6 + ring * 3),
          t * (6 + ring * 3) + Math.PI * 1.75
        );
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();
    }

    if (!state.vortexSnapTriggered) {
      const pullProgress = state.climaxTriggered
        ? Math.min(1, (t - state.climaxTime) / (2.38 - state.climaxTime))
        : 0;
      const glitchIntensity = state.climaxTriggered ? 1 : Math.min(1, t / state.climaxTime);
      const curY = state.y + (vortexY - state.y) * Math.pow(pullProgress, 1.6);
      const curScale = Math.max(0.04, 1 - Math.pow(pullProgress, 1.45));
      const spin = pullProgress * Math.PI * 1.8;

      const sliceCount = 4;
      const boxH = state.radius * 2.5;
      const sliceH = boxH / sliceCount;

      for (let s = 0; s < sliceCount; s++) {
        const yTop = -boxH / 2 + s * sliceH;
        const shift =
          Math.sin(t * 48 + s * 2.7) * (6 + glitchIntensity * 22) * (1 - pullProgress * 0.4);
        const flickerHide = Math.sin(t * 65 + s * 4.1) > 0.86 && glitchIntensity > 0.35;
        if (flickerHide) continue;

        ctx.save();
        try {
          ctx.translate(state.x, curY);
          ctx.rotate(spin);
          ctx.scale(curScale, curScale * (1 - pullProgress * 0.35));

          ctx.beginPath();
          ctx.rect(-state.radius * 2, yTop, state.radius * 4, Math.max(1, sliceH + 0.5));
          ctx.clip();

          ctx.save();
          try {
            ctx.translate(shift, 0);
            drawBossSnapshotSilhouette(ctx, state, inHitStop);
          } finally {
            ctx.restore();
          }

          ctx.globalAlpha = 0.45 * glitchIntensity;
          ctx.fillStyle = s % 2 === 0 ? '#22D3EE' : '#EC4899';
          ctx.fillRect(
            -state.radius * 1.2 + shift * 1.35,
            yTop + 1,
            state.radius * 2.4,
            Math.max(2, sliceH * 0.36)
          );
        } finally {
          ctx.restore();
        }
      }
    }
  }

  // ==================== 4. CRYO SHATTER ====================
  else if (state.animType === 'cryo_shatter') {
    if (!state.climaxTriggered) {
      const p = Math.min(1, t / state.climaxTime);
      const vib = 2 + p * 7.5;
      const jx = (Math.random() - 0.5) * vib;
      const jy = (Math.random() - 0.5) * vib;

      ctx.save();
      ctx.translate(state.x + jx, state.y + jy);
      drawBossSnapshotSilhouette(ctx, state, inHitStop || p > 0.86);

      const innerGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, state.radius * 1.1);
      innerGlow.addColorStop(0, `rgba(224, 242, 254, ${(0.25 + p * 0.65).toFixed(2)})`);
      innerGlow.addColorStop(0.6, `rgba(56, 189, 248, ${(0.12 + p * 0.42).toFixed(2)})`);
      innerGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = innerGlow;
      ctx.beginPath();
      ctx.arc(0, 0, state.radius * 1.15, 0, Math.PI * 2);
      ctx.fill();

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const crack of state.cracks) {
        if (t < crack.triggerTime) continue;
        const grow = Math.min(1, (t - crack.triggerTime) / 0.24);
        const maxSegs = crack.points.length - 1;
        const fSeg = grow * maxSegs;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(crack.points[0].x, crack.points[0].y);
        for (let k = 1; k <= maxSegs; k++) {
          if (fSeg >= k) {
            ctx.lineTo(crack.points[k].x, crack.points[k].y);
          } else if (fSeg > k - 1) {
            const frac = fSeg - (k - 1);
            const prev = crack.points[k - 1];
            const next = crack.points[k];
            ctx.lineTo(prev.x + (next.x - prev.x) * frac, prev.y + (next.y - prev.y) * frac);
            break;
          }
        }
        const baseW = crack.width * (0.85 + p * 0.55);
        ctx.globalAlpha = 0.32;
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = baseW * 2.6;
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = crack.color;
        ctx.lineWidth = baseW;
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }
  }

  // ==================== 5. ORBITAL ANNIHILATION ====================
  else if (state.animType === 'orbital_annihilation') {
    const lockEnd = 0.9;
    const beamEnd = 2.1;

    // Phase 1 (0 -> 0.9s): 3 converging gold-cyan laser targeting rings + crosshair
    if (t < lockEnd) {
      const p = Math.min(1, t / lockEnd);
      const jx = (Math.random() - 0.5) * (1.5 + p * 4);
      const jy = (Math.random() - 0.5) * (1.5 + p * 4);

      ctx.save();
      ctx.translate(state.x + jx, state.y + jy);
      drawBossSnapshotSilhouette(ctx, state, inHitStop || Math.sin(t * 28) > 0.85);
      ctx.restore();

      // Vertical orbital pilot laser thread descending from top
      ctx.save();
      ctx.globalAlpha = 0.25 + p * 0.55;
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(state.x - 1.5, 0, 3, state.y);
      ctx.globalAlpha = 0.4 + p * 0.5;
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(state.x - 0.7, 0, 1.4, state.y);

      // 3 converging targeting rings with tactical ticks
      for (let i = 0; i < 3; i++) {
        const startR = state.radius * (2.6 + i * 0.85);
        const targetR = state.radius * (0.65 + i * 0.32);
        const ease = 1 - Math.pow(1 - p, 2.2);
        const ringR = startR + (targetR - startR) * ease;
        const rot = t * (i % 2 === 0 ? 2.4 : -3.1) + i * 1.1;
        const color = i === 1 ? '#FDE047' : '#22D3EE';

        // Halo
        ctx.strokeStyle = color;
        ctx.globalAlpha = (0.16 + p * 0.24);
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(state.x, state.y, ringR, 0, Math.PI * 2);
        ctx.stroke();

        // Crisp dashed reticle ring
        ctx.globalAlpha = 0.55 + p * 0.45;
        ctx.lineWidth = i === 1 ? 2.2 : 1.6;
        ctx.setLineDash(i === 1 ? [14, 8] : [22, 10]);
        ctx.beginPath();
        ctx.arc(state.x, state.y, ringR, rot, rot + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Crosshair brackets
      const crossR = state.radius * (1.8 - p * 0.65);
      ctx.strokeStyle = '#FDE047';
      ctx.globalAlpha = 0.45 + p * 0.55;
      ctx.lineWidth = 1.6;
      const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      for (const [dx, dy] of dirs) {
        ctx.beginPath();
        ctx.moveTo(state.x + dx * (crossR * 0.38), state.y + dy * (crossR * 0.38));
        ctx.lineTo(state.x + dx * crossR, state.y + dy * crossR);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Phase 2 (0.9 -> 2.1s): Massive vertical orbital beam melting boss + rising sparks
    else if (t < beamEnd) {
      const bp = (t - lockEnd) / (beamEnd - lockEnd);
      const beamPulse = 1 + Math.sin(t * 42) * 0.08;
      const meltScale = Math.max(0.08, 1 - Math.pow(bp, 1.35));
      const coreW = (34 + Math.sin(t * 36) * 4) * beamPulse;
      const midW = coreW * 2.15;
      const outerW = coreW * 3.5;

      // Boss dissolving inside the beam
      if (bp < 0.88) {
        const jx = (Math.random() - 0.5) * 9;
        const jy = (Math.random() - 0.5) * 6;
        ctx.save();
        ctx.translate(state.x + jx, state.y + jy);
        ctx.scale(meltScale, meltScale * (1 + bp * 0.25));
        ctx.globalAlpha = Math.max(0.1, 1 - bp * 1.08);
        drawBossSnapshotSilhouette(ctx, state, true);
        ctx.restore();
      }

      // Multi-layer vertical orbital beam from top of screen through boss
      ctx.save();
      const beamBottom = Math.min(worldH, state.y + state.radius * 1.45 + bp * 40);

      // Outer atmospheric cyan sheath
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = '#06B6D4';
      ctx.fillRect(state.x - outerW / 2, 0, outerW, beamBottom);

      // Mid sky-blue plasma envelope
      ctx.globalAlpha = 0.34;
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(state.x - midW / 2, 0, midW, beamBottom);

      // Inner incandescent cyan-white jacket
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = '#BAE6FD';
      ctx.fillRect(state.x - coreW * 0.72, 0, coreW * 1.44, beamBottom);

      // Pure blinding white laser core
      ctx.globalAlpha = 0.96;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(state.x - coreW * 0.42, 0, coreW * 0.84, beamBottom);

      // Gold-cyan containment side rails
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(state.x - midW * 0.52, 0, 2.2, beamBottom);
      ctx.fillRect(state.x + midW * 0.52 - 2.2, 0, 2.2, beamBottom);

      // Impact crater energy pool around the melting boss
      const impactR = state.radius * (1.55 + Math.sin(t * 32) * 0.18);
      const impactGrad = ctx.createRadialGradient(state.x, state.y, 4, state.x, state.y, impactR);
      impactGrad.addColorStop(0, '#FFFFFF');
      impactGrad.addColorStop(0.35, 'rgba(125, 211, 252, 0.88)');
      impactGrad.addColorStop(0.7, 'rgba(34, 211, 238, 0.35)');
      impactGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = impactGrad;
      ctx.beginPath();
      ctx.ellipse(state.x, state.y, impactR, impactR * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();

      // Horizontal energy shock rings sliding up the beam
      for (let r = 0; r < 3; r++) {
        const phase = (t * 2.8 + r * 0.33) % 1;
        const ry = state.y - phase * state.y;
        ctx.globalAlpha = (1 - phase) * 0.65;
        ctx.strokeStyle = r % 2 === 0 ? '#FFFFFF' : '#FDE047';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(state.x, ry, midW * 0.62, 7, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Phase 3 (2.1 -> 3.0s): Beam collapses into razor-thin white thread + residual glow
    else {
      const cp = Math.min(1, (t - beamEnd) / 0.55);
      const fade = Math.max(0, 1 - cp);
      if (fade > 0.01) {
        const w = Math.max(1, 26 * Math.pow(fade, 2.2));
        ctx.save();
        ctx.globalAlpha = fade * 0.35;
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(state.x - w * 1.4, 0, w * 2.8, state.y + 30);

        ctx.globalAlpha = fade * 0.95;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(state.x - Math.max(0.8, w * 0.35), 0, Math.max(1.6, w * 0.7), state.y + 30);

        drawStarFlare(ctx, state.x, state.y, 75 * fade, 14 * fade, '#E0F2FE', fade * 0.85, t * 2);
        ctx.restore();
      }
    }
  }

  // ==================== 6. PLASMA BISECTION ====================
  else if (state.animType === 'plasma_bisection') {
    const slashAngle = state.bisectAngle; // e.g. -0.52 rad
    const nx = -Math.sin(slashAngle);
    const ny = Math.cos(slashAngle);
    const cutLen = Math.hypot(worldW, worldH) * 0.7;
    const dx = Math.cos(slashAngle);
    const dy = Math.sin(slashAngle);

    // Phase 1 (0 -> 0.5s): Boss frozen + blinding diagonal crimson-white slash across full screen
    // Phase 2 (0.5 -> 1.2s): Dramatic pause with crackling electric/plasma arcs along seam
    // Phase 3 (1.2 -> 2.0s): Two clipped boss halves drift apart with counter-rotation
    // Phase 4 (2.0 -> 3.0s): Dual simultaneous detonations of both halves!
    if (!state.secondaryClimaxTriggered) {
      const splitProgress = t < 1.2 ? 0 : Math.min(1, (t - 1.2) / 0.8);
      const easeSplit = splitProgress * splitProgress * (3 - 2 * splitProgress);
      const sepDist = easeSplit * (state.radius * 0.95 + 22);
      const rotDelta = easeSplit * 0.26;
      const vib = t >= 0.5 && t < 1.2 ? 1.8 + ((t - 0.5) / 0.7) * 2.5 : 0;

      // Render two clipped diagonal halves of the Boss Snapshot
      for (const side of [-1, 1] as const) {
        ctx.save();
        const jx = vib > 0 ? (Math.random() - 0.5) * vib : 0;
        const jy = vib > 0 ? (Math.random() - 0.5) * vib : 0;
        const offX = nx * side * sepDist + dx * side * (easeSplit * 8);
        const offY = ny * side * sepDist + dy * side * (easeSplit * 8);

        ctx.translate(state.x + offX + jx, state.y + offY + jy);
        ctx.rotate(side * rotDelta);

        // Diagonal half-plane clip along `slashAngle`
        ctx.save();
        try {
          ctx.rotate(slashAngle);
          const clipExtent = Math.max(40, state.radius * 3.2);
          ctx.beginPath();
          if (side === -1) {
            ctx.rect(-clipExtent, -clipExtent, clipExtent * 2, clipExtent);
          } else {
            ctx.rect(-clipExtent, 0, clipExtent * 2, clipExtent);
          }
          ctx.clip();
          ctx.rotate(-slashAngle);

          drawBossSnapshotSilhouette(ctx, state, inHitStop || (t > 1.85 && Math.sin(t * 50) > 0));
        } finally {
          ctx.restore();
        }

        // Glowing seared crimson-white cut edge on each half once split begins
        if (t >= 0.25) {
          const edgeAlpha = Math.min(1, (t - 0.25) / 0.25);
          ctx.save();
          ctx.rotate(slashAngle);
          const halfSpan = state.radius * 1.15;
          ctx.globalAlpha = edgeAlpha * 0.45;
          ctx.strokeStyle = '#FB7185';
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.moveTo(-halfSpan, 0);
          ctx.lineTo(halfSpan, 0);
          ctx.stroke();

          ctx.globalAlpha = edgeAlpha * 0.95;
          ctx.strokeStyle = '#FFF1F2';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(-halfSpan, 0);
          ctx.lineTo(halfSpan, 0);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }
    }

    // Diagonal full-width plasma blade sweep (0.05 -> 0.65s)
    if (t >= 0.04 && t < 0.72) {
      const sp = Math.min(1, (t - 0.04) / 0.22);
      const fade = t < 0.28 ? 1 : Math.max(0, 1 - (t - 0.28) / 0.44);
      const sx1 = state.x - dx * cutLen;
      const sy1 = state.y - dy * cutLen;
      const sx2 = sx1 + dx * cutLen * 2 * sp;
      const sy2 = sy1 + dy * cutLen * 2 * sp;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.globalAlpha = fade * 0.28;
      ctx.strokeStyle = '#E11D48';
      ctx.lineWidth = 24 * fade + 6;
      ctx.beginPath();
      ctx.moveTo(sx1, sy1);
      ctx.lineTo(sx2, sy2);
      ctx.stroke();

      ctx.globalAlpha = fade * 0.68;
      ctx.strokeStyle = '#FB7185';
      ctx.lineWidth = 10 * fade + 2;
      ctx.stroke();

      ctx.globalAlpha = fade;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3.6 * fade + 1;
      ctx.stroke();
      ctx.restore();
    }

    // Crackling plasma arcs along the cut seam during 0.5 -> 1.85s
    if (t >= 0.45 && t < 1.95) {
      const seamAlpha = t < 1.2 ? 0.9 : Math.max(0, 1 - (t - 1.2) / 0.75);
      const span = state.radius * 1.25;
      drawJaggedLightning(
        ctx,
        state.x - dx * span,
        state.y - dy * span,
        state.x + dx * span,
        state.y + dy * span,
        7,
        9,
        Math.floor(t * 24),
        '#FB7185',
        '#FFFFFF',
        2.1,
        seamAlpha
      );
    }

    // Dual fireball cores right after 2.0s simultaneous detonation
    if (state.secondaryClimaxTriggered) {
      const post = Math.min(1, (t - 2.0) / 0.85);
      const alpha = Math.max(0, 1 - post);
      const sepDist = state.radius * 0.95 + 22;
      for (const side of [-1, 1] as const) {
        const bx = state.x + nx * side * sepDist + dx * side * 8;
        const by = state.y + ny * side * sepDist + dy * side * 8;
        const r = 34 + post * 95;
        ctx.save();
        ctx.globalAlpha = alpha;
        const g = ctx.createRadialGradient(bx, by, 2, bx, by, r);
        g.addColorStop(0, '#FFFFFF');
        g.addColorStop(0.28, '#FDA4AF');
        g.addColorStop(0.62, 'rgba(225, 29, 72, 0.55)');
        g.addColorStop(1, 'rgba(225, 29, 72, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bx, by, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // ==================== 7. SINGULARITY IMPLOSION ====================
  else if (state.animType === 'singularity_implosion') {
    const pullEnd = 1.5;
    const ruptureTime = state.climaxTime; // 2.2s

    if (t < ruptureTime) {
      const pPull = Math.min(1, t / pullEnd);
      const pCompress = t > pullEnd ? Math.min(1, (t - pullEnd) / (ruptureTime - pullEnd)) : 0;

      // Shrinking & twisting boss silhouette pulled into the micro-singularity (0 -> 1.55s)
      if (t < pullEnd + 0.12) {
        const bossScale = Math.max(0.05, 1 - Math.pow(pPull, 1.35));
        const swirlRot = Math.pow(pPull, 1.5) * Math.PI * 2.4;
        ctx.save();
        ctx.translate(state.x, state.y);
        ctx.rotate(swirlRot);
        ctx.scale(bossScale, bossScale * (1 - pPull * 0.25));
        ctx.globalAlpha = Math.max(0.08, 1 - Math.pow(pPull, 2.2));
        drawBossSnapshotSilhouette(ctx, state, inHitStop || pPull > 0.85);
        ctx.restore();
      }

      // Spiraling armor fragments & energy streaks sucked into the singularity
      ctx.save();
      for (const strand of state.implosionStrands) {
        const spiralAngle = strand.angle + t * (2.6 + pPull * 3.5);
        const curR = Math.max(4, strand.dist * (1 - pCompress * 0.88));
        const tailR = curR + strand.length * (1 - pCompress * 0.5);
        const x1 = state.x + Math.cos(spiralAngle) * curR;
        const y1 = state.y + Math.sin(spiralAngle) * curR;
        const x2 = state.x + Math.cos(spiralAngle - 0.22) * tailR;
        const y2 = state.y + Math.sin(spiralAngle - 0.22) * tailR;
        ctx.globalAlpha = Math.min(0.95, 0.28 + pPull * 0.7) * Math.min(1, curR / 24);
        ctx.strokeStyle = strand.color;
        ctx.lineWidth = strand.width;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      ctx.restore();

      // Rotating violet-gold accretion disk & black event horizon
      const diskFactor =
        t < pullEnd
          ? 0.35 + Math.sin(pPull * Math.PI * 0.5) * 0.9
          : Math.max(0.08, 1.25 * (1 - Math.pow(pCompress, 1.4)));
      const holeR = state.radius * 0.42 * diskFactor;
      const diskOuterR = state.radius * 1.48 * diskFactor;

      ctx.save();
      ctx.translate(state.x, state.y);

      // Outer violet gravitational halo
      const haloGrad = ctx.createRadialGradient(0, 0, holeR * 0.8, 0, 0, diskOuterR * 1.35);
      haloGrad.addColorStop(0, 'rgba(168, 85, 247, 0.75)');
      haloGrad.addColorStop(0.55, 'rgba(245, 158, 11, 0.34)');
      haloGrad.addColorStop(1, 'rgba(139, 92, 246, 0)');
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(0, 0, diskOuterR * 1.35, 0, Math.PI * 2);
      ctx.fill();

      // Tilted rotating accretion rings (violet & gold)
      for (let ring = 0; ring < 3; ring++) {
        ctx.save();
        ctx.rotate(t * (ring % 2 === 0 ? 3.8 : -4.6) + ring * 0.9);
        ctx.strokeStyle = ring === 1 ? '#FBBF24' : ring === 0 ? '#C084FC' : '#F5D0FE';
        ctx.globalAlpha = 0.75 - ring * 0.14;
        ctx.lineWidth = 3.2 - ring * 0.6;
        ctx.beginPath();
        ctx.ellipse(
          0,
          0,
          diskOuterR * (0.62 + ring * 0.18),
          diskOuterR * (0.28 + ring * 0.12),
          0,
          0,
          Math.PI * 1.65
        );
        ctx.stroke();
        ctx.restore();
      }

      // Pitch-black singularity core
      if (pCompress < 0.78) {
        ctx.fillStyle = '#020617';
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(4, holeR), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#E9D5FF';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // 1.5 -> 2.2s: Blinding white pinpoint star right before gravitational rupture
      if (t >= pullEnd) {
        const starR = 14 + Math.sin(pCompress * Math.PI) * 58 + pCompress * 26;
        drawStarFlare(ctx, 0, 0, starR, starR * 0.18, '#FFFFFF', 0.95, t * 4);
        drawStarFlare(ctx, 0, 0, starR * 0.78, starR * 0.25, '#C084FC', 0.7, -t * 3);
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(0, 0, 5 + (1 - pCompress) * 7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else {
      // Post-rupture starry white-violet burst
      const post = Math.min(1, (t - ruptureTime) / 0.8);
      const alpha = Math.max(0, 1 - post);
      const burstR = 90 + post * 230;
      ctx.save();
      ctx.globalAlpha = alpha;
      const g = ctx.createRadialGradient(state.x, state.y, 4, state.x, state.y, burstR);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.28, '#E9D5FF');
      g.addColorStop(0.65, 'rgba(168, 85, 247, 0.45)');
      g.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(state.x, state.y, burstR, 0, Math.PI * 2);
      ctx.fill();
      drawStarFlare(ctx, state.x, state.y, 130 * alpha, 16 * alpha, '#FFFFFF', alpha, post * 1.4);
      ctx.restore();
    }
  }

  // ==================== 8. EMP EXECUTION ====================
  else if (state.animType === 'emp_execution') {
    const empClimax = state.climaxTime; // 1.7s

    if (t < empClimax) {
      const p = Math.min(1, t / empClimax);
      const jitterAmp = 3.5 + p * 11;
      const jx = (Math.random() - 0.5) * jitterAmp;
      const jy = (Math.random() - 0.5) * jitterAmp;
      const flashOn = inHitStop || Math.sin(t * 58) > 0.35 || p > 0.85;

      // Chaotically jittering electrocuted boss
      ctx.save();
      ctx.translate(state.x + jx, state.y + jy);
      drawBossSnapshotSilhouette(ctx, state, flashOn);

      // Electric cyan overload corona over boss hull
      const corona = ctx.createRadialGradient(0, 0, 4, 0, 0, state.radius * 1.35);
      corona.addColorStop(0, `rgba(255, 255, 255, ${(0.25 + p * 0.55).toFixed(2)})`);
      corona.addColorStop(0.5, `rgba(103, 232, 249, ${(0.2 + p * 0.45).toFixed(2)})`);
      corona.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = corona;
      ctx.beginPath();
      ctx.arc(0, 0, state.radius * 1.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 7 jagged cyan-white lightning arcs striking into boss from multiple perimeter angles
      const arcCount = 7;
      const stepSeed = Math.floor(t * 22);
      for (let i = 0; i < arcCount; i++) {
        // Stagger arcs in rapidly during first 0.55s
        if (t < i * 0.08) continue;
        const baseAngle = (Math.PI * 2 * i) / arcCount + Math.sin(stepSeed * 0.7 + i) * 0.16;
        const startDist = Math.max(worldW, worldH) * 0.55;
        const sx = state.x + Math.cos(baseAngle) * startDist;
        const sy = state.y + Math.sin(baseAngle) * startDist;
        const tx = state.x + Math.cos(baseAngle + 0.2) * (state.radius * 0.35);
        const ty = state.y + Math.sin(baseAngle + 0.2) * (state.radius * 0.35);
        const flicker = Math.sin(t * 44 + i * 2.1) > -0.45 ? 0.95 : 0.35;
        drawJaggedLightning(
          ctx,
          sx,
          sy,
          tx,
          ty,
          8,
          18 + p * 12,
          stepSeed + i * 17,
          '#22D3EE',
          '#FFFFFF',
          2.2 + p * 1.2,
          flicker
        );
      }

      // Short crackling outgoing surface arcs around the boss
      for (let j = 0; j < 4; j++) {
        const a1 = t * 5 + (j * Math.PI) / 2;
        const a2 = a1 + 1.1;
        const rArc = state.radius * (0.95 + p * 0.35);
        drawJaggedLightning(
          ctx,
          state.x + Math.cos(a1) * rArc,
          state.y + Math.sin(a1) * rArc,
          state.x + Math.cos(a2) * rArc,
          state.y + Math.sin(a2) * rArc,
          4,
          9,
          stepSeed + j * 31,
          '#67E8F9',
          '#FFFFFF',
          1.5,
          0.8
        );
      }
    } else {
      // Phase 2 (1.7 -> 3.0s): Spherical EMP lightning web expanding across entire screen
      const post = Math.min(1, (t - empClimax) / 1.15);
      const ease = 1 - Math.pow(1 - post, 2.4);
      const domeR = state.radius * 0.6 + ease * Math.max(worldW, worldH) * 0.72;
      const alpha = Math.max(0, 1 - post);

      ctx.save();
      // Translucent spherical EMP field
      const empGrad = ctx.createRadialGradient(state.x, state.y, domeR * 0.55, state.x, state.y, domeR);
      empGrad.addColorStop(0, 'rgba(34, 211, 238, 0)');
      empGrad.addColorStop(0.82, `rgba(34, 211, 238, ${(alpha * 0.24).toFixed(3)})`);
      empGrad.addColorStop(0.96, `rgba(224, 242, 254, ${(alpha * 0.72).toFixed(3)})`);
      empGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = empGrad;
      ctx.beginPath();
      ctx.arc(state.x, state.y, domeR, 0, Math.PI * 2);
      ctx.fill();

      // Perimeter jagged electric web arcs around the expanding EMP sphere
      const webNodes = 8;
      const webSeed = Math.floor(t * 20);
      for (let i = 0; i < webNodes; i++) {
        const a1 = (Math.PI * 2 * i) / webNodes + post * 0.6;
        const a2 = (Math.PI * 2 * ((i + 1) % webNodes)) / webNodes + post * 0.6;
        drawJaggedLightning(
          ctx,
          state.x + Math.cos(a1) * domeR * 0.94,
          state.y + Math.sin(a1) * domeR * 0.94,
          state.x + Math.cos(a2) * domeR * 0.94,
          state.y + Math.sin(a2) * domeR * 0.94,
          5,
          14 * alpha + 3,
          webSeed + i * 11,
          '#38BDF8',
          '#FFFFFF',
          2.2 * alpha + 0.8,
          alpha * 0.9
        );
      }

      // Residual central EMP discharge star
      if (post < 0.45) {
        const starAlpha = 1 - post / 0.45;
        drawStarFlare(ctx, state.x, state.y, 110 * starAlpha, 18 * starAlpha, '#E0F2FE', starAlpha, t * 3);
      }
      ctx.restore();
    }
  }

  // ==================== 9. SOLAR MELTDOWN ====================
  else if (state.animType === 'solar_meltdown') {
    const meltdownClimax = state.climaxTime; // 1.6s

    if (t < meltdownClimax) {
      const p = Math.min(1, t / meltdownClimax);
      const jx = (Math.random() - 0.5) * (2 + p * 8.5);
      const jy = (Math.random() - 0.5) * (2 + p * 8.5);
      const jetCount = 6;
      // Accelerating turbine angular angle (quadratic integral of angular velocity)
      const turbineAngle = t * 2.2 + p * p * 11.5;

      // 6 rotating molten plasma turbine jets erupting from boss center
      ctx.save();
      ctx.translate(state.x, state.y);
      ctx.rotate(turbineAngle);
      for (let i = 0; i < jetCount; i++) {
        const a = (Math.PI * 2 * i) / jetCount;
        const jetLen = state.radius * (0.75 + p * 2.6) * (0.9 + 0.15 * Math.sin(t * 25 + i));
        const jetBaseW = 5 + p * 13;
        ctx.save();
        ctx.rotate(a);

        // Outer fiery red-orange cone
        ctx.globalAlpha = 0.35 + p * 0.45;
        ctx.fillStyle = '#EA580C';
        ctx.beginPath();
        ctx.moveTo(0, -jetBaseW * 0.9);
        ctx.lineTo(jetLen, -jetBaseW * 0.22);
        ctx.lineTo(jetLen * 1.12, 0);
        ctx.lineTo(jetLen, jetBaseW * 0.22);
        ctx.lineTo(0, jetBaseW * 0.9);
        ctx.closePath();
        ctx.fill();

        // Mid amber-yellow jet
        ctx.globalAlpha = 0.65 + p * 0.3;
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.moveTo(0, -jetBaseW * 0.52);
        ctx.lineTo(jetLen * 0.88, 0);
        ctx.lineTo(0, jetBaseW * 0.52);
        ctx.closePath();
        ctx.fill();

        // White-hot plasma core jet
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = '#FFFBEB';
        ctx.beginPath();
        ctx.moveTo(0, -jetBaseW * 0.24);
        ctx.lineTo(jetLen * 0.62, 0);
        ctx.lineTo(0, jetBaseW * 0.24);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // Boss silhouette heating from normal -> bright orange -> blinding white
      ctx.save();
      ctx.translate(state.x + jx, state.y + jy);
      const swell = 1 + p * 0.16;
      ctx.scale(swell, swell);
      drawBossSnapshotSilhouette(ctx, state, inHitStop || p > 0.74);

      // Progressive thermal glow envelope
      const heatGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, state.radius * (1.1 + p * 0.45));
      if (p < 0.55) {
        const k = p / 0.55;
        heatGrad.addColorStop(0, `rgba(254, 215, 170, ${(0.25 + k * 0.55).toFixed(2)})`);
        heatGrad.addColorStop(0.55, `rgba(249, 115, 22, ${(0.18 + k * 0.48).toFixed(2)})`);
        heatGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
      } else {
        const k = (p - 0.55) / 0.45;
        heatGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.8 + k * 0.2).toFixed(2)})`);
        heatGrad.addColorStop(0.42, `rgba(254, 240, 138, ${(0.72 + k * 0.24).toFixed(2)})`);
        heatGrad.addColorStop(0.76, `rgba(249, 115, 22, ${(0.5 + k * 0.3).toFixed(2)})`);
        heatGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      }
      ctx.fillStyle = heatGrad;
      ctx.beginPath();
      ctx.arc(0, 0, state.radius * (1.15 + p * 0.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      // Phase 2 (1.6 -> 3.0s): Mini-sun flare + solar corona dissolving into embers
      const post = Math.min(1, (t - meltdownClimax) / 1.25);
      const alpha = Math.max(0, 1 - post);
      const sunR = 115 + post * 165;

      ctx.save();
      ctx.globalAlpha = alpha;
      const sunGrad = ctx.createRadialGradient(state.x, state.y, 4, state.x, state.y, sunR);
      sunGrad.addColorStop(0, '#FFFFFF');
      sunGrad.addColorStop(0.28, '#FEF08A');
      sunGrad.addColorStop(0.58, 'rgba(249, 115, 22, 0.62)');
      sunGrad.addColorStop(0.84, 'rgba(220, 38, 38, 0.25)');
      sunGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(state.x, state.y, sunR, 0, Math.PI * 2);
      ctx.fill();

      drawStarFlare(ctx, state.x, state.y, 135 * alpha, 24 * alpha, '#FEF08A', alpha * 0.85, t * 1.4);
      ctx.restore();
    }
  } else if (state.animType === 'chrono_fracture') {
    // 10. «Хроно-распад»: 4 временных эха, трескающийся циферблат и разлёт осколков времени (0 shadowBlur)
    const climax = state.climaxTime;
    if (t < climax) {
      const p = Math.min(1, t / Math.max(0.01, climax));
      const eased = p * p;
      const spread = eased * 68;
      // Cracking rotating chrono dial behind the Boss
      ctx.save();
      ctx.translate(state.x, state.y);
      ctx.globalAlpha = 0.28 + p * 0.52;
      const dialR = state.radius * (1.28 + p * 0.18);
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, dialR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#E879F9';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, dialR * 0.84, 0, Math.PI * 2);
      ctx.stroke();
      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI) / 6 + t * (1.8 - p * 1.3);
        const tickLen = k % 3 === 0 ? 11 : 6;
        ctx.strokeStyle = k % 3 === 0 ? '#E2E8F0' : '#7DD3FC';
        ctx.lineWidth = k % 3 === 0 ? 2 : 1.1;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (dialR - tickLen), Math.sin(a) * (dialR - tickLen));
        ctx.lineTo(Math.cos(a) * dialR, Math.sin(a) * dialR);
        ctx.stroke();
      }
      // Two slowing clock hands splitting apart
      const slowRot = Math.sin(p * Math.PI) * 0.9;
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(-Math.PI / 2 + t * 5.2 * (1 - p * 0.72)) * dialR * 0.72, Math.sin(-Math.PI / 2 + t * 5.2 * (1 - p * 0.72)) * dialR * 0.72);
      ctx.stroke();
      ctx.strokeStyle = '#F0ABFC';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(Math.PI / 4 - slowRot * 2.4) * dialR * 0.55, Math.sin(Math.PI / 4 - slowRot * 2.4) * dialR * 0.55);
      ctx.stroke();
      // Fracture lines across dial near climax
      if (p > 0.45) {
        const cp = (p - 0.45) / 0.55;
        for (let c = 0; c < 6; c++) {
          const ca = c * 1.05 + 0.3;
          ctx.strokeStyle = '#FFFFFF';
          ctx.globalAlpha = cp * 0.85;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ca) * state.radius * 0.25, Math.sin(ca) * state.radius * 0.25);
          ctx.lineTo(Math.cos(ca + 0.14) * dialR * (0.55 + cp * 0.45), Math.sin(ca + 0.14) * dialR * (0.55 + cp * 0.45));
          ctx.stroke();
        }
      }
      ctx.restore();

      // 4 displaced temporal echoes of the Boss
      const echoes = [
        { dx: -spread, dy: -spread * 0.26, tint: 'rgba(56, 189, 248, 0.36)', rot: -p * 0.16 },
        { dx: spread, dy: spread * 0.24, tint: 'rgba(232, 121, 249, 0.36)', rot: p * 0.16 },
        { dx: -spread * 0.55, dy: spread * 0.42, tint: 'rgba(226, 232, 240, 0.34)', rot: -p * 0.08 },
        { dx: spread * 0.48, dy: -spread * 0.38, tint: 'rgba(125, 211, 252, 0.3)', rot: p * 0.1 },
      ];
      for (const ec of echoes) {
        ctx.save();
        ctx.translate(state.x + ec.dx, state.y + ec.dy);
        ctx.rotate(ec.rot);
        ctx.globalAlpha = Math.max(0.14, (1 - p * 0.52) * 0.7);
        drawBossSnapshotSilhouette(ctx, state, p > 0.78);
        ctx.fillStyle = ec.tint;
        ctx.beginPath();
        ctx.arc(0, 0, state.radius * 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.save();
      ctx.translate(state.x, state.y);
      ctx.globalAlpha = Math.max(0.12, 1 - p * 0.78);
      drawBossSnapshotSilhouette(ctx, state, inHitStop || (p > 0.65 && Math.sin(t * 28 * (1 - p * 0.5)) > 0.35));
      ctx.restore();
    } else {
      const post = Math.min(1, (t - climax) / 1.2);
      const alpha = Math.max(0, 1 - post);
      ctx.save();
      // Expanding double chrono shockwave rings
      ctx.globalAlpha = alpha * 0.65;
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 4.5 * alpha;
      ctx.beginPath();
      ctx.arc(state.x, state.y, 18 + post * 155, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = alpha * 0.8;
      ctx.strokeStyle = '#F0ABFC';
      ctx.lineWidth = 2.5 * alpha;
      ctx.beginPath();
      ctx.arc(state.x, state.y, 12 + post * 112, 0, Math.PI * 2);
      ctx.stroke();
      // 20 crystallized temporal shards flying outward
      for (let i = 0; i < 20; i++) {
        const a = i * 0.314159 + (i % 3) * 0.14;
        const speed = 75 + (i % 5) * 32;
        const dist = post * speed;
        const sx = state.x + Math.cos(a) * dist;
        const sy = state.y + Math.sin(a) * dist;
        const sz = (5 + (i % 4) * 2.5) * alpha;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(a + post * 3.8);
        ctx.globalAlpha = alpha * 0.9;
        ctx.fillStyle = i % 3 === 0 ? '#E2E8F0' : i % 3 === 1 ? '#38BDF8' : '#E879F9';
        ctx.beginPath();
        ctx.moveTo(0, -sz * 1.4);
        ctx.lineTo(sz * 0.65, 0);
        ctx.lineTo(0, sz * 1.1);
        ctx.lineTo(-sz * 0.65, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      drawStarFlare(ctx, state.x, state.y, 128 * alpha, 18 * alpha, '#E2E8F0', alpha * 0.92, -t * 1.8);
      ctx.restore();
    }
  } else if (state.animType === 'antimatter_collapse') {
    // 11. «Антиматериальный коллапс»: спиральные потоки антиматерии, двойной горизонт событий и двойной разрывной фронт (0 shadowBlur)
    const climax = state.climaxTime;
    if (t < climax) {
      const p = Math.min(1, t / Math.max(0.01, climax));
      const scaleX = Math.max(0.08, 1 - p * 0.92);
      const scaleY = 1 + p * 0.72;
      // Spiral infalling antimatter particles (24 max)
      ctx.save();
      for (let i = 0; i < 24; i++) {
        const phase = ((i / 24) + p * 1.65) % 1;
        const r = state.radius * (2.25 * (1 - phase) + 0.08);
        const a = i * 0.52 + t * 4.8 + phase * 3.4;
        const px = state.x + Math.cos(a) * r;
        const py = state.y + Math.sin(a) * r;
        ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.85;
        ctx.fillStyle = i % 2 === 0 ? '#E879F9' : '#FFFFFF';
        ctx.beginPath();
        ctx.arc(px, py, 2.2 + (1 - phase) * 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#C084FC';
        ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.35;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(state.x + Math.cos(a - 0.35) * (r + 14), state.y + Math.sin(a - 0.35) * (r + 14));
        ctx.stroke();
      }
      ctx.restore();

      // Double inverted event horizon rings
      ctx.save();
      const hzR = state.radius * (1.35 - p * 0.92);
      ctx.strokeStyle = '#A855F7';
      ctx.globalAlpha = 0.45 + p * 0.45;
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.arc(state.x, state.y, hzR + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#090212';
      ctx.globalAlpha = 0.55 + p * 0.4;
      ctx.beginPath();
      ctx.arc(state.x, state.y, Math.max(4, hzR * 0.65), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(state.x, state.y, Math.max(6, hzR), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.translate(state.x, state.y);
      ctx.scale(scaleX, scaleY);
      drawBossSnapshotSilhouette(ctx, state, true);
      ctx.restore();

      // Glowing antimatter rift slit
      ctx.save();
      ctx.globalAlpha = 0.35 + p * 0.5;
      ctx.fillStyle = '#C084FC';
      ctx.fillRect(state.x - 8, state.y - state.radius * scaleY, 16, state.radius * 2 * scaleY);
      ctx.globalAlpha = 0.55 + p * 0.45;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(state.x - 2.6, state.y - state.radius * scaleY, 5.2, state.radius * 2 * scaleY);
      ctx.restore();
    } else {
      const post = Math.min(1, (t - climax) / 1.25);
      const alpha = Math.max(0, 1 - post);
      ctx.save();
      // Dual rupture shockwave front (white-violet outer + dark obsidian inner + violet mid)
      ctx.globalAlpha = alpha * 0.42;
      ctx.strokeStyle = '#A855F7';
      ctx.lineWidth = 14 * alpha;
      ctx.beginPath();
      ctx.arc(state.x, state.y, 20 + post * 165, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4.5 * alpha;
      ctx.beginPath();
      ctx.arc(state.x, state.y, 24 + post * 168, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#0F172A';
      ctx.globalAlpha = alpha * 0.9;
      ctx.lineWidth = 9 * alpha;
      ctx.beginPath();
      ctx.arc(state.x, state.y, 12 + post * 118, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#E879F9';
      ctx.lineWidth = 2.5 * alpha;
      ctx.beginPath();
      ctx.arc(state.x, state.y, 16 + post * 124, 0, Math.PI * 2);
      ctx.stroke();
      // Radial antimatter sparks (18)
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * Math.PI * 2 + 0.15;
        const r = 18 + post * (90 + (k % 3) * 42);
        ctx.fillStyle = k % 2 === 0 ? '#FFFFFF' : '#E879F9';
        ctx.globalAlpha = alpha * 0.85;
        ctx.beginPath();
        ctx.arc(state.x + Math.cos(a) * r, state.y + Math.sin(a) * r, 3.2 * alpha, 0, Math.PI * 2);
        ctx.fill();
      }
      drawStarFlare(ctx, state.x, state.y, 120 * alpha, 20 * alpha, '#F5D0FE', alpha * 0.9, t * 2.2);
      ctx.restore();
    }
  } else if (state.animType === 'orbital_barrage') {
    // 12. «Орбитальный ковровый удар»: прицельные сетки, 6 каскадных косых попаданий с ударными кольцами и финальный залп в центр (0 shadowBlur)
    const climax = state.climaxTime;
    if (t < climax) {
      const p = Math.min(1, t / Math.max(0.01, climax));
      const shake = p > 0.25 ? 6.5 * p : 0;
      ctx.save();
      ctx.translate(state.x + (Math.sin(t * 97) * shake), state.y + (Math.cos(t * 83) * shake * 0.7));
      drawBossSnapshotSilhouette(ctx, state, p > 0.76 || (p > 0.2 && Math.floor(t * 22) % 2 === 0));
      ctx.restore();

      const targets = [
        { ox: -0.62, oy: -0.35, trig: 0.18 },
        { ox: 0.58, oy: -0.28, trig: 0.3 },
        { ox: -0.38, oy: 0.32, trig: 0.42 },
        { ox: 0.42, oy: 0.28, trig: 0.54 },
        { ox: -0.1, oy: -0.45, trig: 0.65 },
        { ox: 0, oy: 0, trig: 0.76 },
      ];
      // Pre-strike red targeting reticles across the hull
      for (const tg of targets) {
        const tx = state.x + tg.ox * state.radius;
        const ty = state.y + tg.oy * state.radius;
        if (p < tg.trig) {
          const lockP = p / Math.max(0.01, tg.trig);
          const rr = 22 - lockP * 9;
          ctx.save();
          ctx.globalAlpha = 0.35 + lockP * 0.6;
          ctx.strokeStyle = '#FB7185';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(tx, ty, rr, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(tx - rr - 4, ty);
          ctx.lineTo(tx + rr + 4, ty);
          ctx.moveTo(tx, ty - rr - 4);
          ctx.lineTo(tx, ty + rr + 4);
          ctx.stroke();
          ctx.restore();
        } else if (p <= tg.trig + 0.26) {
          const hitP = (p - tg.trig) / 0.26;
          const ba = 1 - hitP;
          const isFinal = tg.ox === 0 && tg.oy === 0;
          ctx.save();
          ctx.globalAlpha = ba * 0.42;
          ctx.strokeStyle = isFinal ? '#FB923C' : '#38BDF8';
          ctx.lineWidth = isFinal ? 24 : 11;
          ctx.beginPath();
          ctx.moveTo(tx + 44, 0);
          ctx.lineTo(tx, ty);
          ctx.stroke();
          ctx.globalAlpha = ba;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = isFinal ? 6 : 3.2;
          ctx.stroke();
          // Impact shock ring on hull
          ctx.strokeStyle = isFinal ? '#FEF08A' : '#7DD3FC';
          ctx.globalAlpha = ba * 0.9;
          ctx.lineWidth = 2.6 * ba;
          ctx.beginPath();
          ctx.arc(tx, ty, (isFinal ? 18 : 10) + hitP * (isFinal ? 68 : 42), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
      // Glowing hull fissure cracks appearing after barrage starts
      if (p > 0.5) {
        const cp = (p - 0.5) / 0.5;
        ctx.save();
        ctx.globalAlpha = cp * 0.9;
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(state.x - state.radius * 0.7, state.y - 8);
        ctx.lineTo(state.x - 10, state.y + 4);
        ctx.lineTo(state.x + state.radius * 0.65, state.y - 6);
        ctx.stroke();
        ctx.restore();
      }
    } else {
      const post = Math.min(1, (t - climax) / 1.15);
      const alpha = Math.max(0, 1 - post);
      ctx.save();
      ctx.globalAlpha = alpha * 0.7;
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 6 * alpha;
      ctx.beginPath();
      ctx.arc(state.x, state.y, 18 + post * 160, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#FB923C';
      ctx.lineWidth = 3.5 * alpha;
      ctx.beginPath();
      ctx.arc(state.x, state.y, 10 + post * 110, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + 0.1;
        const r = post * (85 + (i % 4) * 28);
        ctx.fillStyle = i % 2 === 0 ? '#FEF08A' : '#38BDF8';
        ctx.globalAlpha = alpha;
        ctx.fillRect(state.x + Math.cos(a) * r - 2.5, state.y + Math.sin(a) * r - 2.5, 5 * alpha, 5 * alpha);
      }
      drawStarFlare(ctx, state.x, state.y, 138 * alpha, 24 * alpha, '#38BDF8', alpha * 0.92, t * 2);
      ctx.restore();
    }
  } else if (state.animType === 'acid_dissolve') {
    // 13. «Кислотное растворение»: кислотные трещины по силуэту, зелёные пары/пузыри и распад ядра на шипящие капли (0 shadowBlur)
    const climax = state.climaxTime;
    if (t < climax) {
      const p = Math.min(1, t / Math.max(0.01, climax));
      ctx.save();
      ctx.translate(state.x, state.y);
      ctx.scale(Math.max(0.16, 1 - p * 0.62), Math.max(0.16, 1 - p * 0.62));
      ctx.globalAlpha = Math.max(0.12, 1 - p * 0.78);
      drawBossSnapshotSilhouette(ctx, state, false);
      // Translucent green corrosive dissolution mask directly over hull
      ctx.globalAlpha = 0.28 + p * 0.48;
      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.arc(0, 0, state.radius * 0.96, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Spreading emerald corrosion cracks across silhouette
      ctx.save();
      ctx.globalAlpha = 0.35 + p * 0.58;
      ctx.strokeStyle = '#4ADE80';
      ctx.lineWidth = 2.6;
      for (let c = 0; c < 6; c++) {
        const ca = c * 1.04 + 0.2;
        const len = state.radius * (0.28 + p * 0.78);
        ctx.beginPath();
        ctx.moveTo(state.x, state.y);
        ctx.lineTo(state.x + Math.cos(ca) * len * 0.5, state.y + Math.sin(ca) * len * 0.5);
        ctx.lineTo(state.x + Math.cos(ca + 0.22) * len, state.y + Math.sin(ca + 0.22) * len);
        ctx.stroke();
      }
      ctx.restore();

      // Bubbling acid pools & rising vapor puffs (20 total)
      for (let k = 0; k < 20; k++) {
        const isVapor = k >= 12;
        if (!isVapor) {
          const a = k * 0.52 + t * 1.9;
          const r = state.radius * (1 - p * 0.48) * (0.45 + (k % 3) * 0.24);
          const bx = state.x + Math.cos(a) * r;
          const by = state.y + Math.sin(a) * r;
          const br = 3.5 + (k % 4) * 2.4 + Math.sin(t * 16 + k) * 1.8;
          ctx.save();
          ctx.globalAlpha = (0.32 + 0.42 * Math.sin(t * 13 + k)) * (1 - p * 0.25);
          ctx.fillStyle = k % 2 === 0 ? '#4ADE80' : '#A3E635';
          ctx.beginPath();
          ctx.arc(bx, by, Math.max(1.5, br), 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ECFCCB';
          ctx.lineWidth = 1.1;
          ctx.stroke();
          ctx.restore();
        } else {
          const vi = k - 12;
          const cycle = (t * 0.9 + vi * 0.14) % 1;
          const vx = state.x + (vi - 3.5) * (state.radius * 0.24) + Math.sin(t * 4 + vi) * 8;
          const vy = state.y + state.radius * 0.15 - cycle * 88;
          ctx.save();
          ctx.globalAlpha = Math.sin(cycle * Math.PI) * 0.45;
          ctx.fillStyle = '#86EFAC';
          ctx.beginPath();
          ctx.arc(vx, vy, 6 + cycle * 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    } else {
      const post = Math.min(1, (t - climax) / 1.2);
      const alpha = Math.max(0, 1 - post);
      ctx.save();
      ctx.globalAlpha = alpha * 0.55;
      ctx.fillStyle = '#22C55E';
      ctx.beginPath();
      ctx.arc(state.x, state.y, 26 + post * 102, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = '#A3E635';
      ctx.lineWidth = 3.5 * alpha;
      ctx.beginPath();
      ctx.arc(state.x, state.y, 22 + post * 128, 0, Math.PI * 2);
      ctx.stroke();
      // 18 sizzling acid droplets bursting outward & sagging downward
      for (let d = 0; d < 18; d++) {
        const a = (d / 18) * Math.PI * 2 + 0.12;
        const dx = state.x + Math.cos(a) * post * (72 + (d % 4) * 26);
        const dy = state.y + Math.sin(a) * post * (64 + (d % 3) * 24) + post * post * 38;
        ctx.fillStyle = d % 2 === 0 ? '#A3E635' : '#4ADE80';
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(dx, dy, 2.8 + (d % 3) * 1.6 * alpha, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  } else if (state.animType === 'quantum_vaporize') {
    // 14. «Квантовое испарение»: глитч-сдвиги срезов корпуса, вспыхивающая квантовая матрица и бирюзовые воксели (0 shadowBlur)
    const climax = state.climaxTime;
    if (t < climax) {
      const p = Math.min(1, t / Math.max(0.01, climax));
      const scanY = state.y - state.radius - 12 + p * (state.radius * 2 + 24);
      // Horizontal glitch slices of the un-scanned bottom part of the Boss
      const slices = 4;
      const sliceH = (state.radius * 2.4) / slices;
      for (let s = 0; s < slices; s++) {
        const syTop = Math.max(scanY, state.y - state.radius * 1.2 + s * sliceH);
        const syBot = state.y - state.radius * 1.2 + (s + 1) * sliceH;
        if (syBot - syTop <= 1) continue;
        const jitterX = Math.sin(t * 42 + s * 2.7) * (4 + p * 12) * (s % 2 === 0 ? 1 : -1);
        ctx.save();
        try {
          ctx.beginPath();
          ctx.rect(state.x - state.radius * 2.2, syTop, state.radius * 4.4, syBot - syTop);
          ctx.clip();
          ctx.translate(state.x + jitterX, state.y);
          drawBossSnapshotSilhouette(ctx, state, p > 0.72 && s === 1);
        } finally {
          ctx.restore();
        }
      }

      // Flashing quantum matrix grid over scanned region
      ctx.save();
      ctx.strokeStyle = '#22D3EE';
      ctx.globalAlpha = 0.25 + 0.25 * Math.sin(t * 24);
      ctx.lineWidth = 1;
      const left = state.x - state.radius * 1.1;
      const right = state.x + state.radius * 1.1;
      const top = state.y - state.radius;
      for (let gx = left; gx <= right; gx += 16) {
        ctx.beginPath();
        ctx.moveTo(gx, top);
        ctx.lineTo(gx, Math.max(top, scanY));
        ctx.stroke();
      }
      for (let gy = top; gy <= scanY; gy += 16) {
        ctx.beginPath();
        ctx.moveTo(left, gy);
        ctx.lineTo(right, gy);
        ctx.stroke();
      }
      ctx.restore();

      // Horizontal quantum scanner laser line (3-layer, 0 shadowBlur)
      ctx.save();
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = '#22D3EE';
      ctx.fillRect(state.x - state.radius * 1.5, scanY - 7, state.radius * 3, 14);
      ctx.globalAlpha = 0.52;
      ctx.fillStyle = '#C084FC';
      ctx.fillRect(state.x - state.radius * 1.4, scanY - 3.5, state.radius * 2.8, 7);
      ctx.globalAlpha = 0.96;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(state.x - state.radius * 1.35, scanY - 1.4, state.radius * 2.7, 2.8);
      ctx.restore();

      // Ascending turquoise/violet digital voxels above scanner (22)
      for (let k = 0; k < 22; k++) {
        const px = state.x - state.radius * 1.05 + ((k * 37) % Math.max(12, Math.round(state.radius * 2.1)));
        const py = scanY - ((t * 105 + k * 21) % 88);
        const sz = k % 3 === 0 ? 5.5 : 3.5;
        ctx.save();
        ctx.globalAlpha = 0.72;
        ctx.fillStyle = k % 3 === 0 ? '#22D3EE' : k % 3 === 1 ? '#E879F9' : '#FFFFFF';
        ctx.fillRect(px, py, sz, sz);
        ctx.restore();
      }
    } else {
      const post = Math.min(1, (t - climax) / 1.15);
      const alpha = Math.max(0, 1 - post);
      ctx.save();
      // Residual energy ring + scattering cyan voxels
      ctx.globalAlpha = alpha * 0.75;
      ctx.strokeStyle = '#22D3EE';
      ctx.lineWidth = 4 * alpha;
      ctx.beginPath();
      ctx.arc(state.x, state.y, 16 + post * 145, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 2.2 * alpha;
      ctx.beginPath();
      ctx.arc(state.x, state.y, 12 + post * 102, 0, Math.PI * 2);
      ctx.stroke();
      for (let v = 0; v < 20; v++) {
        const a = (v / 20) * Math.PI * 2 + 0.2;
        const r = post * (65 + (v % 4) * 30);
        const sz = (5 + (v % 3) * 2) * alpha;
        ctx.fillStyle = v % 2 === 0 ? '#22D3EE' : '#E879F9';
        ctx.globalAlpha = alpha;
        ctx.fillRect(state.x + Math.cos(a) * r - sz * 0.5, state.y + Math.sin(a) * r - sz * 0.5, sz, sz);
      }
      drawStarFlare(ctx, state.x, state.y, 108 * alpha, 16 * alpha, '#22D3EE', alpha * 0.88, -t * 1.6);
      ctx.restore();
    }
  }

  // ==================== 15. GRAVITY CRUSH («Гравитационный пресс») ====================
  else if (state.animType === 'gravity_crush') {
    const crushEnd = 1.4;
    const snapTime = state.climaxTime; // 2.1s

    if (t < crushEnd) {
      const p = Math.min(1, t / crushEnd);
      const ease = p * p * (3 - 2 * p);
      const scaleX = Math.max(0.08, 1 - ease * 0.92);
      const scaleY = 1 + ease * 0.24;
      const planeOffset = Math.max(8, state.radius * 2.15 * (1 - ease) + state.radius * 0.14);
      const planeH = state.radius * 2.65;
      const jx = (Math.random() - 0.5) * (1.8 + p * 5);

      // Squashing Boss silhouette between the two force planes
      ctx.save();
      ctx.translate(state.x + jx, state.y);
      ctx.scale(scaleX, scaleY);
      drawBossSnapshotSilhouette(ctx, state, inHitStop || p > 0.78);
      ctx.restore();

      // Left & right glowing violet-gold force press planes
      for (const side of [-1, 1] as const) {
        const px = state.x + side * planeOffset;
        ctx.save();
        // Outer violet pressure aura
        ctx.globalAlpha = 0.28 + p * 0.28;
        ctx.fillStyle = '#A855F7';
        ctx.fillRect(px - 10, state.y - planeH / 2, 20, planeH);

        // Mid gold-violet energy wall
        ctx.globalAlpha = 0.65 + p * 0.25;
        ctx.fillStyle = '#FBBF24';
        ctx.fillRect(px - 3.5, state.y - planeH * 0.48, 7, planeH * 0.96);

        // Crisp white contact edge
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(px - 1.2, state.y - planeH * 0.46, 2.4, planeH * 0.92);

        // Inward chevron pressure indicators
        ctx.strokeStyle = '#FDE047';
        ctx.globalAlpha = 0.55 + p * 0.4;
        ctx.lineWidth = 2;
        for (let c = -1; c <= 1; c++) {
          const cy = state.y + c * (planeH * 0.26);
          ctx.beginPath();
          ctx.moveTo(px + side * 14, cy - 8);
          ctx.lineTo(px + side * 5, cy);
          ctx.lineTo(px + side * 14, cy + 8);
          ctx.stroke();
        }
        ctx.restore();
      }
    } else if (t < snapTime) {
      // 1.4–2.1s: Compressed Boss becomes a blinding vertical energy filament
      const fp = Math.min(1, (t - crushEnd) / (snapTime - crushEnd));
      const vib = 1 + Math.sin(t * 62) * 0.28;
      const filH = state.radius * (2.5 + fp * 1.15);
      const filW = Math.max(2, (10 - fp * 5.5) * vib);

      ctx.save();
      // Violet outer plasma column
      ctx.globalAlpha = 0.35 + fp * 0.35;
      ctx.fillStyle = '#C084FC';
      ctx.fillRect(state.x - filW * 2.4, state.y - filH / 2, filW * 4.8, filH);

      // Gold mid energy thread
      ctx.globalAlpha = 0.72 + fp * 0.25;
      ctx.fillStyle = '#FBBF24';
      ctx.fillRect(state.x - filW, state.y - filH * 0.48, filW * 2, filH * 0.96);

      // Blinding white core filament
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(state.x - Math.max(1.2, filW * 0.45), state.y - filH * 0.5, Math.max(2.4, filW * 0.9), filH);

      drawStarFlare(ctx, state.x, state.y, 44 + fp * 48, 8 + fp * 8, '#FFFFFF', 0.92, t * 4);
      ctx.restore();
    } else {
      // 2.1–3.0s: Filament snaps with a powerful horizontal rupture beam
      const post = Math.min(1, (t - snapTime) / 0.9);
      const fade = Math.max(0, 1 - post);
      const beamH = Math.max(1.5, (38 * (1 - post * 0.85)) * fade);

      ctx.save();
      // Horizontal violet rupture wave across full screen
      ctx.globalAlpha = fade * 0.32;
      ctx.fillStyle = '#A855F7';
      ctx.fillRect(0, state.y - beamH * 1.8, worldW, beamH * 3.6);

      // Horizontal golden blast ribbon
      ctx.globalAlpha = fade * 0.7;
      ctx.fillStyle = '#FBBF24';
      ctx.fillRect(0, state.y - beamH * 0.7, worldW, beamH * 1.4);

      // Blinding white horizontal tear line
      ctx.globalAlpha = fade;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, state.y - Math.max(1, beamH * 0.26), worldW, Math.max(2, beamH * 0.52));

      drawStarFlare(ctx, state.x, state.y, 125 * fade, 18 * fade, '#F5D0FE', fade * 0.95, t * 2.5);
      ctx.restore();
    }
  }

  // ==================== 16. SONIC SHATTER («Резонансный распад») ====================
  else if (state.animType === 'sonic_shatter') {
    const shatterTime = state.climaxTime; // 1.5s

    if (t < shatterTime) {
      const p = Math.min(1, t / shatterTime);
      const vibAmp = 2.5 + p * p * 12;
      const jx = Math.sin(t * 95) * vibAmp;
      const jy = Math.cos(t * 82) * vibAmp * 0.65;

      // 5 rapid turquoise-white ultrasonic rings pulsing outward from Boss center
      for (let ring = 0; ring < 5; ring++) {
        const ringPhase = (t * 2.45 + ring * 0.2) % 1;
        const ringR = state.radius * (0.28 + ringPhase * 2.35);
        const ringAlpha = (1 - ringPhase) * (0.45 + p * 0.45);
        ctx.save();
        ctx.strokeStyle = '#2DD4BF';
        ctx.globalAlpha = ringAlpha * 0.38;
        ctx.lineWidth = 6 * (1 - ringPhase) + 2;
        ctx.beginPath();
        ctx.arc(state.x, state.y, ringR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#F0FDFA';
        ctx.globalAlpha = ringAlpha;
        ctx.lineWidth = 2.1 * (1 - ringPhase) + 0.8;
        ctx.beginPath();
        ctx.arc(state.x, state.y, ringR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Resonating Boss hull + white triangulated stress mesh
      ctx.save();
      ctx.translate(state.x + jx, state.y + jy);
      drawBossSnapshotSilhouette(ctx, state, inHitStop || (p > 0.78 && Math.sin(t * 60) > 0));

      // White stress mesh tightening over hull
      const meshAlpha = Math.min(0.95, p * 1.15);
      const r = state.radius * 0.98;
      ctx.strokeStyle = '#FFFFFF';
      ctx.globalAlpha = meshAlpha;
      ctx.lineWidth = 1.4 + p * 1.1;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a1 = (Math.PI * 2 * i) / 8 + 0.2;
        const a2 = (Math.PI * 2 * ((i + 3) % 8)) / 8 + 0.2;
        const rad1 = r * (0.45 + (i % 2) * 0.48);
        const rad2 = r * (0.55 + ((i + 1) % 2) * 0.4);
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a1) * rad1, Math.sin(a1) * rad1 * 0.85);
        if (p > 0.35) {
          ctx.lineTo(Math.cos(a2) * rad2, Math.sin(a2) * rad2 * 0.85);
        }
      }
      ctx.stroke();

      // Inner turquoise resonance glow
      const resGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.1);
      resGrad.addColorStop(0, `rgba(240, 253, 250, ${(0.18 + p * 0.65).toFixed(2)})`);
      resGrad.addColorStop(0.6, `rgba(45, 212, 191, ${(0.12 + p * 0.4).toFixed(2)})`);
      resGrad.addColorStop(1, 'rgba(45, 212, 191, 0)');
      ctx.fillStyle = resGrad;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      // 1.5–3.0s: Shatter burst glow (22 shards fly outward via shared debris renderer!)
      const post = Math.min(1, (t - shatterTime) / 1.1);
      const alpha = Math.max(0, 1 - post);
      ctx.save();
      drawStarFlare(ctx, state.x, state.y, 115 * alpha, 16 * alpha, '#5EEAD4', alpha * 0.9, t * 2.2);
      ctx.restore();
    }
  }

  // ==================== 17. NANO SWARM CONSUME («Нано-поглощение») ====================
  else if (state.animType === 'nano_swarm_consume') {
    const consumeEnd = state.climaxTime; // 1.8s
    const nanoCount = 40;

    if (t < consumeEnd) {
      const p = Math.min(1, t / consumeEnd);
      // Boss silhouette progressively eaten from edges using a jagged glitch-polygon clip
      const eatRadius = Math.max(4, state.radius * 1.32 * (1 - Math.pow(p, 1.18)));
      if (p < 0.96) {
        const buildJaggedPath = () => {
          const verts = 18;
          ctx.beginPath();
          for (let v = 0; v < verts; v++) {
            const a = (v * Math.PI * 2) / verts;
            const jag = 0.84 + 0.28 * Math.abs(Math.sin(v * 3.7 + t * 14));
            const rr = eatRadius * jag;
            const vx = state.x + Math.cos(a) * rr;
            const vy = state.y + Math.sin(a) * rr;
            if (v === 0) ctx.moveTo(vx, vy);
            else ctx.lineTo(vx, vy);
          }
          ctx.closePath();
        };

        ctx.save();
        try {
          buildJaggedPath();
          ctx.clip();
          ctx.translate(state.x + (Math.random() - 0.5) * 2.5, state.y + (Math.random() - 0.5) * 2.5);
          drawBossSnapshotSilhouette(ctx, state, inHitStop || p > 0.85);
        } finally {
          ctx.restore();
        }

        // Glowing emerald jagged erosion rim
        ctx.save();
        ctx.strokeStyle = '#10B981';
        ctx.globalAlpha = 0.42;
        ctx.lineWidth = 6.5;
        buildJaggedPath();
        ctx.stroke();

        ctx.strokeStyle = '#A7F3D0';
        ctx.globalAlpha = 0.92;
        ctx.lineWidth = 2;
        buildJaggedPath();
        ctx.stroke();
        ctx.restore();
      }

      // 40 emerald-turquoise nano-particles swarming in from screen edges & orbiting the Boss
      ctx.save();
      for (let i = 0; i < nanoCount; i++) {
        const seedA = (Math.PI * 2 * i) / nanoCount + (i % 5) * 0.17;
        const arriveP = Math.min(1, Math.max(0, (p - (i % 7) * 0.045) / 0.42));
        const startDist = Math.max(worldW, worldH) * 0.48 + (i % 4) * 32;
        const orbitR = Math.max(6, eatRadius * (0.85 + (i % 3) * 0.22));
        const curR = startDist + (orbitR - startDist) * (1 - Math.pow(1 - arriveP, 3));
        const angle = seedA + t * (3.2 + (i % 3) * 1.15) * (i % 2 === 0 ? 1 : -1);
        const nx = state.x + Math.cos(angle) * curR;
        const ny = state.y + Math.sin(angle) * curR * 0.88;
        const sz = 2.2 + (i % 3) * 1.1;

        ctx.globalAlpha = 0.32;
        ctx.fillStyle = '#10B981';
        ctx.beginPath();
        ctx.arc(nx, ny, sz * 2.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 0.95;
        ctx.fillStyle = i % 3 === 0 ? '#FFFFFF' : i % 3 === 1 ? '#34D399' : '#2DD4BF';
        ctx.fillRect(nx - sz * 0.65, ny - sz * 0.65, sz * 1.3, sz * 1.3);
      }
      ctx.restore();
    } else {
      // 1.8–3.0s: Final core flash + nano-swarm gracefully fanning upward
      const post = Math.min(1, (t - consumeEnd) / 1.2);
      const flashAlpha = Math.max(0, 1 - post * 2.2);
      if (flashAlpha > 0.01) {
        drawStarFlare(ctx, state.x, state.y, 92 * flashAlpha, 16 * flashAlpha, '#A7F3D0', flashAlpha, t * 2);
      }

      ctx.save();
      const swarmAlpha = Math.max(0, 1 - Math.pow(post, 1.5));
      for (let i = 0; i < nanoCount; i++) {
        const fanNorm = (i / (nanoCount - 1)) * 2 - 1; // -1..1
        const fanAngle = -Math.PI / 2 + fanNorm * 0.95;
        const spd = 165 + (i % 5) * 48;
        const dist = post * spd * 1.35;
        const sway = Math.sin(t * 7 + i) * 14 * post;
        const nx = state.x + Math.cos(fanAngle) * dist + sway;
        const ny = state.y + Math.sin(fanAngle) * dist;
        const sz = (2.4 + (i % 3) * 1.0) * (1 - post * 0.35);

        ctx.globalAlpha = swarmAlpha * 0.3;
        ctx.fillStyle = '#10B981';
        ctx.beginPath();
        ctx.arc(nx, ny, sz * 2.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = swarmAlpha * 0.95;
        ctx.fillStyle = i % 3 === 0 ? '#ECFDF5' : i % 3 === 1 ? '#34D399' : '#2DD4BF';
        ctx.fillRect(nx - sz * 0.6, ny - sz * 0.6, sz * 1.2, sz * 1.2);
      }
      ctx.restore();
    }
  }

  // ==================== 18. HYPERDRIVE OVERLOAD («Гипер-перегрузка») ====================
  else if (state.animType === 'hyperdrive_overload') {
    const jumpTime = state.climaxTime; // 1.4s

    if (t < jumpTime) {
      const p = Math.min(1, t / jumpTime);
      const stretchEase = Math.pow(p, 1.85);
      const scaleY = 1 + stretchEase * 2.5; // 1 -> 3.5
      const scaleX = Math.max(0.25, 1 - stretchEase * 0.75); // 1 -> 0.25

      // Vertical star-jump warp streaks elongating around Boss
      ctx.save();
      for (let i = 0; i < 18; i++) {
        const ox = ((i * 53) % Math.round(state.radius * 3.4)) - state.radius * 1.7;
        const oy = ((i * 71) % Math.round(state.radius * 2.4)) - state.radius * 1.2;
        const lineLen = 14 + stretchEase * (135 + (i % 4) * 35);
        ctx.globalAlpha = 0.28 + p * 0.62;
        ctx.fillStyle = i % 3 === 0 ? '#FFFFFF' : '#38BDF8';
        ctx.fillRect(state.x + ox, state.y + oy - lineLen * 0.65, i % 2 === 0 ? 2 : 1.3, lineLen);
      }
      ctx.restore();

      // Vertically stretching Boss silhouette pulling upward into FTL
      ctx.save();
      ctx.translate(state.x, state.y - stretchEase * 28);
      ctx.scale(scaleX, scaleY);
      drawBossSnapshotSilhouette(ctx, state, inHitStop || p > 0.65);
      ctx.restore();

      // Red critical instability cracks + hull rupture BEFORE jump so boss clearly explodes
      if (p > 0.35) {
        ctx.save();
        ctx.strokeStyle = '#FB7185';
        ctx.globalAlpha = Math.min(1, (p - 0.35) * 1.6);
        ctx.lineWidth = 2.6;
        for (let c = 0; c < 5; c++) {
          const a = c * 1.25 + 0.3;
          ctx.beginPath();
          ctx.moveTo(state.x, state.y);
          ctx.lineTo(state.x + Math.cos(a) * state.radius * 1.1 * p, state.y + Math.sin(a) * state.radius * 1.4 * p);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Blinding red-blue overcharging hyperdrive reactor core
      const coreR = state.radius * (0.45 + p * 0.85);
      ctx.save();
      const grad = ctx.createRadialGradient(state.x, state.y, 2, state.x, state.y, coreR);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.35, `rgba(254, 202, 202, ${(0.55 + p * 0.45).toFixed(2)})`);
      grad.addColorStop(0.7, `rgba(244, 63, 94, ${(0.35 + p * 0.45).toFixed(2)})`);
      grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(state.x, state.y, coreR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      // 1.4–3.0s: Boss gone into hyperspace -> bright oval warp ring + fading blue flare
      const post = Math.min(1, (t - jumpTime) / 1.4);
      const fade = Math.max(0, 1 - post);
      const ease = 1 - Math.pow(1 - post, 2.5);
      const rx = state.radius * (0.55 + ease * 2.4);
      const ry = state.radius * (0.28 + ease * 1.05);

      ctx.save();
      // Vertical vanishing jump streak
      if (post < 0.35) {
        const streakA = 1 - post / 0.35;
        ctx.globalAlpha = streakA * 0.45;
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(state.x - 10 * streakA, 0, 20 * streakA, state.y + 40);
        ctx.globalAlpha = streakA;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(state.x - 3 * streakA, 0, 6 * streakA, state.y + 40);
      }

      // Bright oval spatial distortion ring
      ctx.strokeStyle = '#38BDF8';
      ctx.globalAlpha = fade * 0.35;
      ctx.lineWidth = 10 * fade + 2;
      ctx.beginPath();
      ctx.ellipse(state.x, state.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.globalAlpha = fade * 0.95;
      ctx.lineWidth = 3 * fade + 0.8;
      ctx.beginPath();
      ctx.ellipse(state.x, state.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      drawStarFlare(ctx, state.x, state.y, 115 * fade, 14 * fade, '#E0F2FE', fade * 0.9, t * 1.5);
      ctx.restore();
    }
  }

  // ==================== 19. LASER GRID SLICE («Лазерная решётка») ====================
  else if (state.animType === 'laser_grid_slice') {
    const sliceEnd = 1.0;
    const cascadeStart = state.climaxTime; // 1.6s
    const r = state.radius;

    // 6 criss-cross diagonal lasers (3 left-to-right, 3 right-to-left)
    const gridLines: Array<{ x1: number; y1: number; x2: number; y2: number; startT: number }> = [
      { x1: state.x - r * 1.5, y1: state.y - r * 1.25, x2: state.x + r * 1.5, y2: state.y + r * 0.35, startT: 0.1 },
      { x1: state.x - r * 1.5, y1: state.y - r * 0.65, x2: state.x + r * 1.5, y2: state.y + r * 0.95, startT: 0.24 },
      { x1: state.x - r * 1.5, y1: state.y - r * 0.05, x2: state.x + r * 1.5, y2: state.y + r * 1.45, startT: 0.38 },
      { x1: state.x + r * 1.5, y1: state.y - r * 1.25, x2: state.x - r * 1.5, y2: state.y + r * 0.35, startT: 0.52 },
      { x1: state.x + r * 1.5, y1: state.y - r * 0.65, x2: state.x - r * 1.5, y2: state.y + r * 0.95, startT: 0.66 },
      { x1: state.x + r * 1.5, y1: state.y - r * 0.05, x2: state.x - r * 1.5, y2: state.y + r * 1.45, startT: 0.8 },
    ];

    if (t < sliceEnd) {
      // Boss intact while 6 lasers carve the criss-cross grid
      ctx.save();
      ctx.translate(state.x, state.y);
      drawBossSnapshotSilhouette(ctx, state, inHitStop);
      ctx.restore();
    } else if (t < cascadeStart + 0.72) {
      // 1.0–1.6s pause + 1.6–2.32s cascading fragment destruction: 4 diamond-clipped fragments aligned with diagonal lasers!
      const pauseP = Math.min(1, (t - sliceEnd) / (cascadeStart - sliceEnd));
      const shift = pauseP * 8;
      const laserAngle = Math.atan2(1.6, 3.0); // matches diagonal laser slope
      const quads: Array<{ qx: number; qy: number; ox: number; oy: number; blastT: number }> = [
        { qx: -r * 1.7, qy: -r * 1.7, ox: -shift, oy: -shift * 0.8, blastT: 1.66 },
        { qx: 0, qy: -r * 1.7, ox: shift, oy: -shift * 0.7, blastT: 1.82 },
        { qx: -r * 1.7, qy: 0, ox: -shift * 0.9, oy: shift, blastT: 1.98 },
        { qx: 0, qy: 0, ox: shift * 0.9, oy: shift * 0.9, blastT: 2.14 },
      ];
      for (const q of quads) {
        if (t >= q.blastT + 0.08) continue;
        ctx.save();
        try {
          ctx.translate(state.x + q.ox, state.y + q.oy);
          ctx.rotate(laserAngle);
          ctx.beginPath();
          ctx.rect(q.qx, q.qy, Math.max(10, r * 1.7), Math.max(10, r * 1.7));
          ctx.clip();
          ctx.rotate(-laserAngle);
          drawBossSnapshotSilhouette(ctx, state, t >= q.blastT - 0.06);
        } finally {
          ctx.restore();
        }
      }
    }

    // Render laser cut lines (0.1 -> 1.85s) + racing white sparks along seams during 1.0 -> 1.6s
    if (t < 1.88) {
      const lineFade = t < cascadeStart ? 1 : Math.max(0, 1 - (t - cascadeStart) / 0.28);
      for (let i = 0; i < gridLines.length; i++) {
        const gl = gridLines[i];
        if (t < gl.startT) continue;
        const drawP = Math.min(1, (t - gl.startT) / 0.16);
        const ex = gl.x1 + (gl.x2 - gl.x1) * drawP;
        const ey = gl.y1 + (gl.y2 - gl.y1) * drawP;

        ctx.save();
        ctx.lineCap = 'round';
        ctx.globalAlpha = lineFade * 0.36;
        ctx.strokeStyle = '#F43F5E';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(gl.x1, gl.y1);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        ctx.globalAlpha = lineFade * 0.95;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.9;
        ctx.stroke();

        // Racing white spark dot along each seam during dramatic pause (1.0 -> 1.6s)
        if (t >= sliceEnd && t < cascadeStart) {
          const sp = ((t - sliceEnd) * 2.2 + i * 0.19) % 1;
          const sx = gl.x1 + (gl.x2 - gl.x1) * sp;
          const sy = gl.y1 + (gl.y2 - gl.y1) * sp;
          ctx.fillStyle = '#FFFFFF';
          ctx.globalAlpha = 0.95;
          ctx.beginPath();
          ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // Cascading micro-explosion fireballs (1.66 -> 2.75s)
    for (const sb of state.subBlasts) {
      if (sb.triggerTime < 1.6 || !sb.triggered || sb.age >= sb.duration) continue;
      const sp = sb.age / sb.duration;
      const rad = sb.radius * (0.45 + sp * 1.45);
      const alpha = Math.max(0, 1 - sp);
      const bx = state.x + sb.dx;
      const by = state.y + sb.dy;
      ctx.save();
      ctx.globalAlpha = alpha;
      const g = ctx.createRadialGradient(bx, by, 1, bx, by, rad);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.35, '#FDA4AF');
      g.addColorStop(0.75, 'rgba(244, 63, 94, 0.55)');
      g.addColorStop(1, 'rgba(244, 63, 94, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, by, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Final bright flash star after cascade (2.25 -> 3.0s)
    if (t >= 2.25) {
      const fp = Math.min(1, (t - 2.25) / 0.72);
      const alpha = Math.max(0, 1 - fp);
      drawStarFlare(ctx, state.x, state.y, 130 * alpha, 18 * alpha, '#FFF1F2', alpha, t * 2);
    }
  }

  // ==================== 20. FUSION CORONA («Термоядерная корона») ====================
  else if (state.animType === 'fusion_corona') {
    const novaTime = state.climaxTime; // 1.5s

    if (t < novaTime) {
      const p = Math.min(1, t / novaTime);
      const ringR = state.radius * (1.75 - Math.pow(p, 1.35) * 1.45);
      const rot = t * (3.2 + p * 6.5);
      const jx = (Math.random() - 0.5) * (2 + p * 7);
      const jy = (Math.random() - 0.5) * (2 + p * 7);

      // Boss heating inside the contracting fusion ring
      ctx.save();
      ctx.translate(state.x + jx, state.y + jy);
      ctx.scale(1 - p * 0.2, 1 - p * 0.2);
      drawBossSnapshotSilhouette(ctx, state, inHitStop || p > 0.72);
      ctx.restore();

      // Rotating golden-orange ring of plasma fire + 6 spiral prominences pulling inward
      ctx.save();
      ctx.translate(state.x, state.y);
      ctx.rotate(rot);

      // Outer crimson-orange halo ring
      ctx.strokeStyle = '#EA580C';
      ctx.globalAlpha = 0.36 + p * 0.35;
      ctx.lineWidth = 14 + p * 6;
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();

      // Mid golden plasma fire ring
      ctx.strokeStyle = '#F59E0B';
      ctx.globalAlpha = 0.8;
      ctx.lineWidth = 6 + p * 3;
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();

      // White-hot inner fire filament
      ctx.strokeStyle = '#FEF08A';
      ctx.globalAlpha = 0.95;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();

      // 6 curved spiral prominences reaching from ring inward toward core
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6;
        const sx = Math.cos(a) * ringR;
        const sy = Math.sin(a) * ringR;
        const cx = Math.cos(a + 0.55) * (ringR * 0.55);
        const cy = Math.sin(a + 0.55) * (ringR * 0.55);
        ctx.strokeStyle = i % 2 === 0 ? '#FBBF24' : '#FB923C';
        ctx.globalAlpha = 0.55 + p * 0.4;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(cx, cy, 0, 0);
        ctx.stroke();
      }
      ctx.restore();
    } else {
      // 1.5–3.0s: Powerful double supernova flash (white core + wide golden & crimson coronas)
      const post = Math.min(1, (t - novaTime) / 1.35);
      const alpha = Math.max(0, 1 - post);
      const crimsonR = 135 + post * 210;
      const goldR = 95 + post * 155;

      ctx.save();
      ctx.globalAlpha = alpha;
      // Wide crimson outer corona
      const crimsonGrad = ctx.createRadialGradient(state.x, state.y, 6, state.x, state.y, crimsonR);
      crimsonGrad.addColorStop(0, '#FFFFFF');
      crimsonGrad.addColorStop(0.24, '#FEF08A');
      crimsonGrad.addColorStop(0.52, 'rgba(245, 158, 11, 0.72)');
      crimsonGrad.addColorStop(0.78, 'rgba(220, 38, 38, 0.42)');
      crimsonGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = crimsonGrad;
      ctx.beginPath();
      ctx.arc(state.x, state.y, crimsonR, 0, Math.PI * 2);
      ctx.fill();

      // Secondary golden pulse corona
      const goldGrad = ctx.createRadialGradient(state.x, state.y, 4, state.x, state.y, goldR);
      goldGrad.addColorStop(0, '#FFFFFF');
      goldGrad.addColorStop(0.45, 'rgba(253, 224, 71, 0.75)');
      goldGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = goldGrad;
      ctx.beginPath();
      ctx.arc(state.x, state.y, goldR, 0, Math.PI * 2);
      ctx.fill();

      drawStarFlare(ctx, state.x, state.y, 155 * alpha, 24 * alpha, '#FEF08A', alpha * 0.95, t * 1.4);
      drawStarFlare(ctx, state.x, state.y, 110 * alpha, 16 * alpha, '#FFFFFF', alpha, -t * 2.1);
      ctx.restore();
    }
  }

  // ==================== SHARED SHOCKWAVE RINGS (strictly zero shadowBlur) ====================
  for (const sw of state.shockwaves) {
    const p = sw.age / sw.duration;
    const alpha = Math.max(0, 1 - p);
    const coreW = Math.max(1, sw.lineWidth * alpha);
    ctx.save();
    ctx.strokeStyle = sw.color;
    ctx.globalAlpha = alpha * 0.28;
    ctx.lineWidth = coreW * 2.6;
    const swR = Math.max(1, Number.isFinite(sw.radius) ? sw.radius : 1);
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, swR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = alpha;
    ctx.lineWidth = coreW;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, swR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // ==================== SHARED DEBRIS, SHARDS, VOXELS, SPARKS, EMBERS ====================
  for (const d of state.debris) {
    const alpha = Math.max(0, 1 - Math.pow(d.life / d.maxLife, 1.55));
    ctx.save();
    if ((d.kind === 'shard' || d.kind === 'spark') && d.trail.length > 1) {
      ctx.strokeStyle = d.color;
      ctx.lineCap = 'round';
      for (let idx = 1; idx < d.trail.length; idx++) {
        const segAlpha = (idx / d.trail.length) * alpha * (d.kind === 'shard' ? 0.5 : 0.4);
        ctx.globalAlpha = segAlpha;
        ctx.lineWidth = d.kind === 'shard' ? (idx / d.trail.length) * 4.2 : 2;
        ctx.beginPath();
        ctx.moveTo(d.trail[idx - 1].x, d.trail[idx - 1].y);
        ctx.lineTo(d.trail[idx].x, d.trail[idx].y);
        ctx.stroke();
      }
    }

    ctx.globalAlpha = d.kind === 'smoke' ? alpha * 0.42 : alpha;
    ctx.translate(d.x, d.y);
    ctx.rotate(d.rot);

    if (d.kind === 'smoke') {
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(0, 0, d.w * 0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'ember') {
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(1.5, d.w * 0.48), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha * 0.35;
      ctx.fillStyle = d.edgeColor;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(2.6, d.w * 0.9), 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'steel') {
      ctx.fillStyle = d.color;
      ctx.strokeStyle = d.edgeColor;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-d.w * 0.5, -d.h * 0.35);
      ctx.lineTo(d.w * 0.35, -d.h * 0.55);
      ctx.lineTo(d.w * 0.55, d.h * 0.25);
      ctx.lineTo(-d.w * 0.3, d.h * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (d.kind === 'shard') {
      ctx.fillStyle = d.color;
      ctx.strokeStyle = d.edgeColor;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(d.w * 0.7, 0);
      ctx.lineTo(-d.w * 0.2, -d.h * 0.65);
      ctx.lineTo(-d.w * 0.65, d.h * 0.12);
      ctx.lineTo(-d.w * 0.1, d.h * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (d.kind === 'voxel') {
      ctx.fillStyle = d.color;
      ctx.fillRect(-d.w / 2, -d.h / 2, d.w, d.h);
      ctx.strokeStyle = d.edgeColor;
      ctx.lineWidth = 0.9;
      ctx.strokeRect(-d.w / 2, -d.h / 2, d.w, d.h);
    } else {
      ctx.fillStyle = d.color;
      ctx.fillRect(-d.w, -d.h / 2, d.w * 2, d.h);
    }
    ctx.restore();
  }

  // ==================== HIT-STOP / CLIMAX SCREEN FLASH ====================
  if (state.screenFlashAlpha > 0.005) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.85, state.screenFlashAlpha);
    ctx.fillStyle = state.screenFlashColor;
    ctx.fillRect(0, 0, worldW, worldH);
    ctx.restore();
  }
  } finally {
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.shadowBlur = 0;
  }
}
