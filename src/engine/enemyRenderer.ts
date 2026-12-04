import { EnemyType } from '../types/game';

export interface EnemyRenderOptions {
  type: EnemyType;
  time: number;
  hitFlash?: boolean;
  slowed?: boolean;
  elite?: boolean;
  bossPhase?: 1 | 2 | 3;
  /** 0..1 proximity danger for sapper */
  danger?: number;
  /** 0..1 sniper charge/lock progress */
  sniperAimProgress?: number;
  /** Distance from sniper center to Bastion in world units */
  sniperLaserLen?: number;
  /** 0..1 shieldbearer impact flare timer ratio */
  shieldFlash?: number;
  /** 0..1 phase jumper pre-blink glitch intensity */
  phaseGlitch?: number;
  /** 0..1 carrier pre-spawn / bay launch flare */
  carrierCharge?: number;
  /** True for undiscovered Archive silhouette cards */
  locked?: boolean;
  /** Optional sector primary tint for scout/accents */
  sectorPrimary?: string;
  /** True when rendering inside Archive/Discovery thumbnail */
  isPreview?: boolean;
  /** True for Omega bosses (Act II Sectors 29-38) */
  omega?: boolean;
  /** True when Reflector shield is active */
  reflectActive?: boolean;
}

export function isBossType(type: EnemyType): boolean {
  return type.startsWith('boss_');
}

export function getEnemyShardColor(type: EnemyType, fallback = '#FB7185'): string {
  switch (type) {
    case 'scout':
      return '#FB7185';
    case 'shieldbearer':
      return '#38BDF8';
    case 'sapper':
      return '#F97316';
    case 'sniper':
      return '#F43F5E';
    case 'phase_jumper':
      return '#C084FC';
    case 'medic':
      return '#34D399';
    case 'carrier':
      return '#818CF8';
    case 'juggernaut':
      return '#FB923C';
    case 'boss_perimeter':
      return '#FB7185';
    case 'boss_engineer':
      return '#E879F9';
    case 'boss_core':
      return '#FBBF24';
    case 'boss_cryo':
      return '#38BDF8';
    case 'boss_architect':
      return '#34D399';
    case 'boss_void':
      return '#C084FC';
    case 'boss_helios':
      return '#F59E0B';
    case 'boss_omega':
      return '#2DD4BF';
    case 'boss_prism':
      return '#60A5FA';
    case 'boss_singularity':
      return '#F43F5E';
    case 'boss_magnetar':
      return '#22D3EE';
    case 'boss_hydra':
      return '#4ADE80';
    case 'boss_crimson':
      return '#F43F5E';
    case 'boss_chronos':
      return '#A78BFA';
    case 'boss_eternity':
      return '#FDE047';
    case 'stealth':
      return '#94A3B8';
    case 'splitter':
      return '#34D399';
    case 'jammer':
      return '#A78BFA';
    case 'shield_proj':
      return '#38BDF8';
    case 'berserker':
      return '#FB7185';
    case 'mortar':
      return '#F97316';
    case 'leech':
      return '#E879F9';
    case 'mirror':
      return '#F8FAFC';
    case 'chrono':
      return '#818CF8';
    case 'incubator':
      return '#4ADE80';
    case 'breaker':
      return '#EF4444';
    case 'commander':
      return '#FBBF24';
    case 'boss_vulcan':
      return '#F97316';
    case 'boss_stormbird':
      return '#38BDF8';
    case 'boss_matriarch':
      return '#E879F9';
    case 'boss_corrosion_hydra':
      return '#84CC16';
    case 'boss_magnet_colossus':
      return '#22D3EE';
    case 'boss_arsenal':
      return '#FB7185';
    case 'boss_chronos_x':
      return '#A78BFA';
    case 'boss_megaconveyor':
      return '#F59E0B';
    case 'boss_stardevourer':
      return '#FB923C';
    case 'boss_nexus_abs':
      return '#FDE047';
    // Act II regular enemies
    case 'warper':
      return '#C084FC';
    case 'parasite':
      return '#84CC16';
    case 'cryo_drone':
      return '#38BDF8';
    case 'siphon':
      return '#E879F9';
    case 'rammer':
      return '#F97316';
    case 'reflector':
      return '#FBBF24';
    case 'brood_queen':
      return '#D946EF';
    case 'linker':
      return '#2DD4BF';
    case 'volatile':
      return '#FB7185';
    case 'nexus_guard':
      return '#FDE047';
    // Act II bosses
    case 'boss_ice_leviathan':
      return '#38BDF8';
    case 'boss_phantom_dreadnought':
      return '#C084FC';
    case 'boss_mirror_emperor':
      return '#E2E8F0';
    case 'boss_energy_devourer':
      return '#E879F9';
    case 'boss_titan_rammer':
      return '#F97316';
    case 'boss_swarm_smith':
      return '#84CC16';
    case 'boss_triple_singularity':
      return '#F43F5E';
    case 'boss_entropy_lord':
      return '#818CF8';
    case 'boss_high_inquisitor':
      return '#FBBF24';
    case 'boss_primal_source':
      return '#FDE047';
    // Act III regular enemies (5.0)
    case 'quantum_wraith':
      return '#38BDF8';
    case 'void_weaver':
      return '#C084FC';
    case 'null_paladin':
      return '#FDE047';
    case 'rift_colossus':
      return '#FB7185';
    case 'chrono_archon':
      return '#2DD4BF';
    // Act III bosses (5.0)
    case 'boss_rift_sentinel':
      return '#38BDF8';
    case 'boss_quantum_hydra':
      return '#34D399';
    case 'boss_void_empress':
      return '#C084FC';
    case 'boss_tachyon_titan':
      return '#22D3EE';
    case 'boss_astral_weaver':
      return '#A78BFA';
    case 'boss_entropy_engine':
      return '#F97316';
    case 'boss_eclipse_monarch':
      return '#FB923C';
    case 'boss_omega_prime':
      return '#F472B6';
    case 'boss_reality_eater':
      return '#E879F9';
    case 'boss_beyond_absolute':
      return '#FDE047';
    // Act IV enemies & bosses
    case 'astral_lancer':
      return '#38BDF8';
    case 'singularity_orb':
      return '#A855F7';
    case 'entropy_sentinel':
      return '#22D3EE';
    case 'abyssal_leecher':
      return '#FB7185';
    case 'cosmic_juggernaut':
      return '#FDE047';
    case 'boss_abyss_warden':
      return '#38BDF8';
    case 'boss_astral_seraph':
      return '#22D3EE';
    case 'boss_gravity_archon':
      return '#A855F7';
    case 'boss_dark_forge_titan':
      return '#F97316';
    case 'boss_prism_sovereign':
      return '#60A5FA';
    case 'boss_pulsar_leviathan':
      return '#2DD4BF';
    case 'boss_chrono_nemesis':
      return '#C084FC';
    case 'boss_crimson_behemoth':
      return '#FB7185';
    case 'boss_supernova_avatar':
      return '#FBBF24';
    case 'boss_eternal_horizon':
      return '#FDE047';
    case 'boss_astral_colossus':
      return '#38BDF8';
    case 'boss_rift_overlord':
      return '#F43F5E';
    default:
      return fallback;
  }
}

// ---------------------------------------------------------------------------
// Low-level high-FPS Canvas 2D helpers (no shadowBlur!)
// ---------------------------------------------------------------------------

function drawPoly(ctx: CanvasRenderingContext2D, pts: [number, number][], close = true) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
    else ctx.lineTo(pts[i][0], pts[i][1]);
  }
  if (close) ctx.closePath();
}

function drawRegularPoly(
  ctx: CanvasRenderingContext2D,
  sides: number,
  radius: number,
  angleOffset = 0,
  cx = 0,
  cy = 0
) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = (Math.PI * 2 * i) / sides + angleOffset;
    const x = cx + Math.cos(a) * radius;
    const y = cy + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/** Fast radial soft bloom without GPU shadowBlur stalls */
function drawGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  innerColor: string,
  outerColor: string,
  alpha = 1
) {
  if (r <= 0.5 || alpha <= 0.01) return;
  const prevAlpha = ctx.globalAlpha;
  ctx.globalAlpha = prevAlpha * alpha;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, innerColor);
  g.addColorStop(0.45, outerColor);
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = prevAlpha;
}

function makeMetalGrad(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  topCol: string,
  midCol: string,
  botCol: string,
  flash: boolean,
  locked: boolean
): string | CanvasGradient {
  if (flash) return '#FFFFFF';
  if (locked) return '#1E293B';
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, topCol);
  g.addColorStop(0.52, midCol);
  g.addColorStop(1, botCol);
  return g;
}

function drawHullCracks(
  ctx: CanvasRenderingContext2D,
  scale: number,
  time: number,
  color = '#FCA5A5',
  coreColor = '#FEF08A'
) {
  const pulse = 0.72 + Math.sin(time * 13) * 0.28;
  const crackPaths: [number, number][][] = [
    [
      [-18 * scale, -14 * scale],
      [-9 * scale, -6 * scale],
      [-12 * scale, 2 * scale],
      [-4 * scale, 9 * scale],
    ],
    [
      [17 * scale, -12 * scale],
      [9 * scale, -4 * scale],
      [13 * scale, 5 * scale],
      [5 * scale, 12 * scale],
    ],
    [
      [-2 * scale, -22 * scale],
      [3 * scale, -12 * scale],
      [-3 * scale, -4 * scale],
    ],
    [
      [-14 * scale, 16 * scale],
      [-5 * scale, 11 * scale],
      [2 * scale, 19 * scale],
    ],
  ];

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Outer crimson-orange glow stroke
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.55 * pulse;
  ctx.lineWidth = 3.2;
  for (const pts of crackPaths) {
    drawPoly(ctx, pts, false);
    ctx.stroke();
  }

  // Crisp incandescent inner filament
  ctx.strokeStyle = coreColor;
  ctx.globalAlpha = 0.92 * pulse;
  ctx.lineWidth = 1.25;
  for (const pts of crackPaths) {
    drawPoly(ctx, pts, false);
    ctx.stroke();
  }
  ctx.restore();
}

function drawEliteBackdrop(ctx: CanvasRenderingContext2D, radius: number, time: number) {
  ctx.save();
  const pulse = 0.7 + Math.sin(time * 5.2) * 0.3;
  drawGlow(
    ctx,
    0,
    0,
    radius + 14,
    'rgba(251, 191, 36, 0.24)',
    'rgba(245, 158, 11, 0.08)',
    pulse
  );

  // Rotating subtle angular diamond/octagon aura
  ctx.save();
  ctx.rotate(time * 0.9);
  ctx.strokeStyle = `rgba(251, 191, 36, ${0.42 + pulse * 0.25})`;
  ctx.lineWidth = 1.3;
  drawRegularPoly(ctx, 4, radius + 8, Math.PI / 4);
  ctx.stroke();

  ctx.rotate(-time * 1.55);
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.32)';
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 5]);
  drawRegularPoly(ctx, 6, radius + 5, 0);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  ctx.restore();
}

function drawEliteChevron(ctx: CanvasRenderingContext2D, topY: number, time: number) {
  const bob = Math.sin(time * 6) * 1.2;
  ctx.save();
  ctx.translate(0, topY + bob);
  // Dark backing plate
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 3.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, 3);
  ctx.lineTo(0, -3.5);
  ctx.lineTo(6, 3);
  ctx.stroke();

  // Gold chevron
  ctx.strokeStyle = '#FDE047';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-6, 3);
  ctx.lineTo(0, -3.5);
  ctx.lineTo(6, 3);
  ctx.stroke();

  // Inner accent chevron
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-3.5, 5.5);
  ctx.lineTo(0, 1.8);
  ctx.lineTo(3.5, 5.5);
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 8 Regular Enemies
// ---------------------------------------------------------------------------

function drawScout(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const { time, hitFlash = false, slowed = false, elite = false, locked = false } = opts;
  const rim = locked
    ? '#475569'
    : hitFlash
      ? '#FFFFFF'
      : elite
        ? '#FBBF24'
        : slowed
          ? '#38BDF8'
          : '#FDA4AF';

  // Layer 1: Flickering rear engine exhaust trail
  if (!locked) {
    const flicker = 0.72 + Math.sin(time * 34) * 0.28;
    const plumeLen = 13 + Math.sin(time * 28) * 3.5;
    const grad = ctx.createLinearGradient(0, -5, 0, -5 - plumeLen);
    grad.addColorStop(0, hitFlash ? 'rgba(255,255,255,0.95)' : 'rgba(253, 164, 175, 0.85)');
    grad.addColorStop(0.45, 'rgba(244, 63, 94, 0.45)');
    grad.addColorStop(1, 'rgba(244, 63, 94, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-3.8, -5);
    ctx.lineTo(3.8, -5);
    ctx.lineTo(0, -5 - plumeLen * flicker);
    ctx.closePath();
    ctx.fill();

    // Inner bright jet needle
    ctx.fillStyle = `rgba(255, 241, 242, ${0.75 * flicker})`;
    ctx.beginPath();
    ctx.moveTo(-1.8, -5);
    ctx.lineTo(1.8, -5);
    ctx.lineTo(0, -5 - plumeLen * 0.52);
    ctx.closePath();
    ctx.fill();
  }

  // Layer 2: Swept delta-wing armored chassis with rear notch
  ctx.fillStyle = makeMetalGrad(
    ctx,
    -14,
    -12,
    14,
    18,
    '#334155',
    '#1E293B',
    '#0F172A',
    hitFlash,
    locked
  );
  ctx.strokeStyle = rim;
  ctx.lineWidth = elite ? 1.8 : 1.35;
  drawPoly(ctx, [
    [0, 18],
    [15, -10],
    [6, -6],
    [0, -10],
    [-6, -6],
    [-15, -10],
  ]);
  ctx.fill();
  ctx.stroke();

  // Layer 3: Sculpted metallic crimson wing-bevel armor plates
  ctx.fillStyle = makeMetalGrad(
    ctx,
    -10,
    -8,
    10,
    14,
    '#FB7185',
    '#E11D48',
    '#881337',
    hitFlash,
    locked
  );
  drawPoly(ctx, [
    [0, 14],
    [10, -6],
    [3.5, -3],
    [0, 1],
    [-3.5, -3],
    [-10, -6],
  ]);
  ctx.fill();

  // Sharp metallic ridge highlight lines
  if (!locked && !hitFlash) {
    ctx.strokeStyle = 'rgba(255, 241, 242, 0.35)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(0, -5);
    ctx.stroke();
  }

  // Layer 4: Glowing energy cockpit visor + soft bloom
  if (!locked) {
    drawGlow(ctx, 0, 5, 10, 'rgba(255, 228, 230, 0.7)', 'rgba(251, 113, 133, 0.25)');
  }
  ctx.fillStyle = locked ? '#475569' : '#FFF1F2';
  drawPoly(ctx, [
    [0, 10.5],
    [3.2, 2.5],
    [0, 4.2],
    [-3.2, 2.5],
  ]);
  ctx.fill();
}

function drawShieldbearer(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const {
    time,
    hitFlash = false,
    slowed = false,
    elite = false,
    shieldFlash = 0,
    locked = false,
  } = opts;
  const rim = locked
    ? '#475569'
    : hitFlash
      ? '#FFFFFF'
      : elite
        ? '#FBBF24'
        : slowed
          ? '#38BDF8'
          : '#94A3B8';

  // Layer 1: Side armored shoulder pauldrons
  ctx.fillStyle = makeMetalGrad(
    ctx,
    -23,
    -10,
    23,
    10,
    '#475569',
    '#1E293B',
    '#0F172A',
    hitFlash,
    locked
  );
  ctx.strokeStyle = rim;
  ctx.lineWidth = 1.3;
  // Left pauldron
  drawPoly(ctx, [
    [-14, -12],
    [-22, -6],
    [-22, 8],
    [-14, 12],
  ]);
  ctx.fill();
  ctx.stroke();
  // Right pauldron
  drawPoly(ctx, [
    [14, -12],
    [22, -6],
    [22, 8],
    [14, 12],
  ]);
  ctx.fill();
  ctx.stroke();

  // Layer 2: Massive wide hexagonal armored core hull
  ctx.fillStyle = makeMetalGrad(
    ctx,
    0,
    -18,
    0,
    18,
    '#334155',
    '#1E293B',
    '#0B1120',
    hitFlash,
    locked
  );
  ctx.strokeStyle = rim;
  ctx.lineWidth = elite ? 2 : 1.6;
  drawPoly(ctx, [
    [-9, -16],
    [9, -16],
    [18, -5],
    [16, 10],
    [8, 16],
    [-8, 16],
    [-16, 10],
    [-18, -5],
  ]);
  ctx.fill();
  ctx.stroke();

  // Inner beveled steel breastplate
  ctx.fillStyle = makeMetalGrad(
    ctx,
    -11,
    -10,
    11,
    10,
    '#475569',
    '#1E293B',
    '#0F172A',
    hitFlash,
    locked
  );
  drawPoly(ctx, [
    [0, -11],
    [11, -4],
    [9, 8],
    [0, 11],
    [-9, 8],
    [-11, -4],
  ]);
  ctx.fill();

  // Layer 3: Glowing armored reactor core
  const pulse = 0.8 + Math.sin(time * 4.5) * 0.2;
  if (!locked) {
    drawGlow(
      ctx,
      0,
      0,
      13,
      'rgba(244, 63, 94, 0.72)',
      'rgba(225, 29, 72, 0.22)',
      pulse
    );
  }
  ctx.fillStyle = locked ? '#334155' : hitFlash ? '#FFFFFF' : '#F43F5E';
  drawRegularPoly(ctx, 6, 6.2, Math.PI / 6);
  ctx.fill();
  ctx.fillStyle = locked ? '#475569' : '#FFE4E6';
  ctx.beginPath();
  ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Layer 4: Curved segmented holographic energy shield in front
  const shieldR = 22.5;
  const startA = Math.PI * 0.16;
  const endA = Math.PI * 0.84;
  const sf = Math.max(0, Math.min(1, shieldFlash));

  if (!locked) {
    // Soft translucent cyan holographic wash band
    ctx.save();
    ctx.strokeStyle = sf > 0.05 ? 'rgba(224, 242, 254, 0.55)' : 'rgba(56, 189, 248, 0.28)';
    ctx.lineWidth = 7.5 + sf * 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 2, shieldR, startA, endA);
    ctx.stroke();

    // 3 segmented holographic energy plates with clean gaps
    const segs = 3;
    const totalSpan = endA - startA;
    const gap = 0.07;
    const segSpan = (totalSpan - gap * (segs - 1)) / segs;

    for (let s = 0; s < segs; s++) {
      const a0 = startA + s * (segSpan + gap);
      const a1 = a0 + segSpan;
      ctx.strokeStyle = sf > 0.05 ? '#F0F9FF' : s === 1 ? '#67E8F9' : '#38BDF8';
      ctx.lineWidth = s === 1 ? 3.4 : 2.8;
      ctx.beginPath();
      ctx.arc(0, 2, shieldR, a0, a1);
      ctx.stroke();

      // Fine holographic inner grid-line tick
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(0, 2, shieldR - 2.6, a0 + 0.04, a1 - 0.04);
      ctx.stroke();
    }

    // Impact point bright flare when deflecting projectiles
    if (sf > 0.02) {
      drawGlow(
        ctx,
        0,
        2 + shieldR,
        16 + sf * 10,
        'rgba(255, 255, 255, 0.95)',
        'rgba(56, 189, 248, 0.55)',
        sf
      );
    }
    ctx.restore();
  } else {
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 2, shieldR, startA, endA);
    ctx.stroke();
  }
}

function drawSapper(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const {
    time,
    hitFlash = false,
    slowed = false,
    elite = false,
    danger = 0,
    locked = false,
    isPreview = false,
  } = opts;

  const pulseFreq = 7 + danger * 18;
  const pulseWave = 0.5 + 0.5 * Math.sin(time * pulseFreq);
  const scalePulse = isPreview ? 1 : 1 + (pulseWave - 0.5) * (0.09 + danger * 0.12);

  // Expanding dashed AoE blast-radius preview in combat when approaching Bastion
  if (!locked && !isPreview && danger > 0.04) {
    const previewR = 32 + danger * 92;
    ctx.save();
    ctx.fillStyle = `rgba(244, 63, 94, ${0.05 + danger * 0.1})`;
    ctx.beginPath();
    ctx.arc(0, 0, previewR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(251, 146, 60, ${0.32 + danger * 0.5})`;
    ctx.lineWidth = 1.2 + danger * 0.9;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, previewR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  ctx.save();
  ctx.scale(scalePulse, scalePulse);

  // Layer 1: Continuously pulsing alarm ring
  if (!locked) {
    const ringR = 19.5 + pulseWave * (2.5 + danger * 3.5);
    ctx.strokeStyle =
      danger > 0.45
        ? `rgba(253, 224, 71, ${0.45 + pulseWave * 0.5})`
        : `rgba(244, 63, 94, ${0.35 + pulseWave * 0.45})`;
    ctx.lineWidth = 1.4 + danger * 0.9;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.5)';
    ctx.lineWidth = 1.3;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, 19.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Layer 2: 4 sharp armored casing "petals" around unstable core (slowly counter-rotating)
  const petalRot = locked ? 0 : time * (0.9 + danger * 2.4);
  ctx.save();
  ctx.rotate(petalRot);
  const petalRim = locked
    ? '#475569'
    : hitFlash
      ? '#FFFFFF'
      : elite
        ? '#FBBF24'
        : slowed
          ? '#38BDF8'
          : '#FB7185';
  for (let k = 0; k < 4; k++) {
    ctx.save();
    ctx.rotate((Math.PI / 2) * k + Math.PI / 4);
    ctx.fillStyle = makeMetalGrad(
      ctx,
      -5,
      -18,
      5,
      -7,
      '#4C0519',
      '#2E1025',
      '#0F172A',
      hitFlash,
      locked
    );
    ctx.strokeStyle = petalRim;
    ctx.lineWidth = 1.35;
    drawPoly(ctx, [
      [0, -19],
      [6.5, -9],
      [3, -6.5],
      [-3, -6.5],
      [-6.5, -9],
    ]);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // Layer 3: Armored containment ring
  ctx.fillStyle = makeMetalGrad(
    ctx,
    -11,
    -11,
    11,
    11,
    '#3F101E',
    '#1E1B2E',
    '#0F172A',
    hitFlash,
    locked
  );
  ctx.strokeStyle = locked ? '#475569' : '#F43F5E';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Layer 4: Incandescent superheated red-orange unstable core
  if (!locked) {
    drawGlow(
      ctx,
      0,
      0,
      15 + pulseWave * 5,
      danger > 0.5 ? 'rgba(254, 240, 138, 0.95)' : 'rgba(251, 146, 60, 0.85)',
      'rgba(244, 63, 94, 0.35)',
      0.7 + pulseWave * 0.3
    );
    const coreGrad = ctx.createRadialGradient(-1, -1, 1, 0, 0, 8.2);
    coreGrad.addColorStop(0, '#FEF9C3');
    coreGrad.addColorStop(0.45, pulseWave > 0.5 ? '#FB923C' : '#F97316');
    coreGrad.addColorStop(1, '#E11D48');
    ctx.fillStyle = hitFlash ? '#FFFFFF' : coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 7.2 + pulseWave * 0.9, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Priority target alert marker when approaching Bastion in combat
  if (!locked && !isPreview && danger > 0.3) {
    const blink = 0.62 + Math.sin(time * 18) * 0.38;
    ctx.save();
    ctx.globalAlpha = blink;
    ctx.fillStyle = '#F43F5E';
    drawPoly(ctx, [
      [0, -35],
      [7, -24],
      [-7, -24],
    ]);
    ctx.fill();
    ctx.fillStyle = '#FEF08A';
    ctx.font = '800 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('!', 0, -25.5);
    ctx.restore();
  }
}

function drawSniper(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const {
    time,
    hitFlash = false,
    slowed = false,
    elite = false,
    sniperAimProgress = 0,
    sniperLaserLen = 0,
    locked = false,
    isPreview = false,
  } = opts;
  const aim = isPreview ? 0.55 : Math.max(0, Math.min(1, sniperAimProgress));
  const rim = locked
    ? '#475569'
    : hitFlash
      ? '#FFFFFF'
      : elite
        ? '#FBBF24'
        : slowed
          ? '#38BDF8'
          : '#FB7185';

  // Combat aiming laser sight: thin dashed -> tightens into bright solid crimson beam
  if (!locked && !isPreview && aim > 0.02 && sniperLaserLen > 0) {
    ctx.save();
    const locking = aim >= 0.72;
    if (!locking) {
      // Thin dashed laser sight that tightens
      ctx.strokeStyle = `rgba(251, 113, 133, ${0.35 + aim * 0.45})`;
      ctx.lineWidth = 1.25;
      ctx.setLineDash([7 - aim * 3, 6 - aim * 3]);
      ctx.lineDashOffset = -time * 48;
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.lineTo(0, sniperLaserLen);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      // Bright solid crimson beam with white-hot core right before discharge
      const intensity = (aim - 0.72) / 0.28;
      ctx.strokeStyle = `rgba(244, 63, 94, ${0.42 + intensity * 0.4})`;
      ctx.lineWidth = 5.5 - intensity * 1.5;
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.lineTo(0, sniperLaserLen);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 241, 242, ${0.75 + intensity * 0.25})`;
      ctx.lineWidth = 1.4 + intensity * 0.9;
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.lineTo(0, sniperLaserLen);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Layer 1: Upper armored capacitor crown
  ctx.fillStyle = makeMetalGrad(
    ctx,
    -11,
    -20,
    11,
    -2,
    '#4C1D95',
    '#2E1065',
    '#0F172A',
    hitFlash,
    locked
  );
  ctx.strokeStyle = rim;
  ctx.lineWidth = elite ? 1.8 : 1.45;
  drawPoly(ctx, [
    [0, -21],
    [11, -11],
    [9, -1],
    [-9, -1],
    [-11, -11],
  ]);
  ctx.fill();
  ctx.stroke();

  // Layer 2: Two long parallel railgun / tuning-fork blade-barrels pointing downward
  const barrelFill = makeMetalGrad(
    ctx,
    0,
    -4,
    0,
    21,
    '#334155',
    '#1E293B',
    '#0F172A',
    hitFlash,
    locked
  );
  ctx.fillStyle = barrelFill;
  ctx.strokeStyle = rim;
  ctx.lineWidth = 1.3;

  // Left barrel blade
  drawPoly(ctx, [
    [-9, -3],
    [-3.6, -1],
    [-4.2, 20],
    [-8.5, 16],
  ]);
  ctx.fill();
  ctx.stroke();

  // Right barrel blade
  drawPoly(ctx, [
    [9, -3],
    [3.6, -1],
    [4.2, 20],
    [8.5, 16],
  ]);
  ctx.fill();
  ctx.stroke();

  // Inner glowing accelerator rail strips along the barrel gap
  if (!locked) {
    ctx.strokeStyle = aim > 0.5 ? '#FDA4AF' : 'rgba(244, 63, 94, 0.7)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-3.6, 1);
    ctx.lineTo(-3.8, 17);
    ctx.moveTo(3.6, 1);
    ctx.lineTo(3.8, 17);
    ctx.stroke();
  }

  // Layer 3: Optical sensor eye on upper crown
  ctx.fillStyle = locked ? '#475569' : '#FDA4AF';
  drawPoly(ctx, [
    [0, -14],
    [4, -9.5],
    [0, -6],
    [-4, -9.5],
  ]);
  ctx.fill();

  // Layer 4: Crimson energy charge building between the twin barrels
  if (!locked) {
    const chargeR = 2.6 + aim * 3.6 + Math.sin(time * 18) * 0.45 * aim;
    drawGlow(
      ctx,
      0,
      7,
      8 + aim * 12,
      'rgba(255, 228, 230, 0.92)',
      'rgba(244, 63, 94, 0.55)',
      0.35 + aim * 0.65
    );
    ctx.fillStyle = aim > 0.7 ? '#FFF1F2' : '#FB7185';
    ctx.beginPath();
    ctx.arc(0, 7, chargeR, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPhaseJumper(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const {
    time,
    hitFlash = false,
    slowed = false,
    elite = false,
    phaseGlitch = 0,
    locked = false,
    isPreview = false,
  } = opts;

  const rim = locked
    ? '#475569'
    : hitFlash
      ? '#FFFFFF'
      : elite
        ? '#FBBF24'
        : slowed
          ? '#38BDF8'
          : '#E9D5FF';

  // Layer 0: Translucent ghost trail behind while moving + pre-blink glitch echo
  if (!locked && !isPreview) {
    // Trailing afterimage upward
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#A855F7';
    drawPoly(ctx, [
      [0, -26],
      [10, -11],
      [0, 3],
      [-10, -11],
    ]);
    ctx.fill();
    ctx.restore();

    if (phaseGlitch > 0.05) {
      const jitter = (Math.sin(time * 68) > 0 ? 1 : -1) * (3 + phaseGlitch * 7);
      ctx.save();
      ctx.globalAlpha = 0.35 + phaseGlitch * 0.3;
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.4;
      drawPoly(ctx, [
        [jitter, -18],
        [jitter + 13, 0],
        [jitter, 18],
        [jitter - 13, 0],
      ]);
      ctx.stroke();
      ctx.strokeStyle = '#E879F9';
      drawPoly(ctx, [
        [-jitter, -18],
        [-jitter + 13, 0],
        [-jitter, 18],
        [-jitter - 13, 0],
      ]);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Hover separation breathing for the fractured chassis pieces
  const split = locked ? 1.5 : 1.8 + Math.sin(time * 5) * 0.9 + phaseGlitch * 2.4;

  // Layer 1: Orbiting tiny violet energy shards
  if (!locked) {
    for (let k = 0; k < 3; k++) {
      const a = time * 2.6 + (k * Math.PI * 2) / 3;
      const ox = Math.cos(a) * 18.5;
      const oy = Math.sin(a) * 12;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(a);
      ctx.fillStyle = k === 0 ? '#F0ABFC' : '#C084FC';
      drawPoly(ctx, [
        [0, -3.2],
        [2, 0],
        [0, 3.2],
        [-2, 0],
      ]);
      ctx.fill();
      ctx.restore();
    }
  }

  // Layer 2: Fractured diamond chassis (3 floating hovering segments)
  const hullGrad = makeMetalGrad(
    ctx,
    -13,
    -18,
    13,
    18,
    '#581C87',
    '#3B0764',
    '#1E1B4B',
    hitFlash,
    locked
  );
  ctx.fillStyle = hullGrad;
  ctx.strokeStyle = rim;
  ctx.lineWidth = elite ? 1.8 : 1.35;

  // Top floating crown shard
  drawPoly(ctx, [
    [0, -18 - split],
    [8.5, -5.5 - split * 0.5],
    [0, -9 - split * 0.5],
    [-8.5, -5.5 - split * 0.5],
  ]);
  ctx.fill();
  ctx.stroke();

  // Left floating wing shard
  drawPoly(ctx, [
    [-13.5 - split, 0],
    [-4.5 - split * 0.4, -7],
    [-3.5 - split * 0.4, 7],
    [-6.5 - split * 0.5, 11],
  ]);
  ctx.fill();
  ctx.stroke();

  // Right floating wing shard
  drawPoly(ctx, [
    [13.5 + split, 0],
    [4.5 + split * 0.4, -7],
    [3.5 + split * 0.4, 7],
    [6.5 + split * 0.5, 11],
  ]);
  ctx.fill();
  ctx.stroke();

  // Bottom floating spear tip
  drawPoly(ctx, [
    [0, 18.5 + split],
    [5.5, 8.5 + split * 0.4],
    [0, 10.5 + split * 0.4],
    [-5.5, 8.5 + split * 0.4],
  ]);
  ctx.fill();
  ctx.stroke();

  // Layer 3: Levitating violet phase core + bloom
  if (!locked) {
    drawGlow(
      ctx,
      0,
      0,
      13 + phaseGlitch * 6,
      'rgba(245, 208, 254, 0.92)',
      'rgba(168, 85, 247, 0.42)'
    );
  }
  ctx.fillStyle = locked ? '#475569' : hitFlash ? '#FFFFFF' : '#D946EF';
  drawPoly(ctx, [
    [0, -7.2],
    [5.2, 0],
    [0, 7.2],
    [-5.2, 0],
  ]);
  ctx.fill();

  ctx.fillStyle = locked ? '#64748B' : '#FAF5FF';
  drawPoly(ctx, [
    [0, -3.5],
    [2.6, 0],
    [0, 3.5],
    [-2.6, 0],
  ]);
  ctx.fill();
}

function drawMedic(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const { time, hitFlash = false, slowed = false, elite = false, locked = false } = opts;
  const rim = locked
    ? '#475569'
    : hitFlash
      ? '#FFFFFF'
      : elite
        ? '#FBBF24'
        : slowed
          ? '#38BDF8'
          : '#34D399';

  // Layer 1: Two smoothly rotating outer stabilizer arcs
  ctx.save();
  ctx.rotate(time * 1.45);
  ctx.strokeStyle = locked ? 'rgba(71,85,105,0.6)' : '#6EE7B7';
  ctx.lineWidth = 2.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, 19.5, -Math.PI * 0.34, Math.PI * 0.34);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 19.5, Math.PI * 0.66, Math.PI * 1.34);
  ctx.stroke();

  // Subtle glowing tip nodes on stabilizer arcs
  if (!locked) {
    ctx.fillStyle = '#A7F3D0';
    for (const a of [-Math.PI * 0.34, Math.PI * 0.34, Math.PI * 0.66, Math.PI * 1.34]) {
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 19.5, Math.sin(a) * 19.5, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Layer 2: Clean armored teal-emerald circular chassis ring
  ctx.fillStyle = makeMetalGrad(
    ctx,
    -14,
    -14,
    14,
    14,
    '#065F46',
    '#064E3B',
    '#022C22',
    hitFlash,
    locked
  );
  ctx.strokeStyle = rim;
  ctx.lineWidth = elite ? 2 : 1.7;
  ctx.beginPath();
  ctx.arc(0, 0, 14.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner metallic bezel ring
  if (!locked && !hitFlash) {
    ctx.strokeStyle = 'rgba(167, 243, 208, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 11.2, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Layer 3: Soft emerald glow + crisp medical cross emblem
  const pulse = 0.8 + Math.sin(time * 4.5) * 0.2;
  if (!locked) {
    drawGlow(
      ctx,
      0,
      0,
      14,
      'rgba(167, 243, 208, 0.75)',
      'rgba(16, 185, 129, 0.26)',
      pulse
    );
  }
  ctx.fillStyle = locked ? '#475569' : hitFlash ? '#FFFFFF' : '#6EE7B7';
  ctx.fillRect(-2.6, -8.2, 5.2, 16.4);
  ctx.fillRect(-8.2, -2.6, 16.4, 5.2);

  // Center luminous white-mint dot
  ctx.fillStyle = locked ? '#64748B' : '#ECFDF5';
  ctx.fillRect(-1.8, -1.8, 3.6, 3.6);
}

function drawCarrier(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const {
    time,
    hitFlash = false,
    slowed = false,
    elite = false,
    carrierCharge = 0,
    locked = false,
    isPreview = false,
  } = opts;
  const charge = isPreview ? 0.35 : Math.max(0, Math.min(1, carrierCharge));
  const rim = locked
    ? '#475569'
    : hitFlash
      ? '#FFFFFF'
      : elite
        ? '#FBBF24'
        : slowed
          ? '#38BDF8'
          : '#818CF8';

  // Layer 1: Central bridge structure + glowing open hangar bay cavity
  ctx.fillStyle = locked ? '#0F172A' : '#1E1B4B';
  ctx.strokeStyle = rim;
  ctx.lineWidth = 1.4;
  ctx.fillRect(-13, -12, 26, 22);
  ctx.strokeRect(-13, -12, 26, 22);

  // Illuminated central hangar bay energy floor
  if (!locked) {
    const bayPulse = 0.65 + Math.sin(time * (4 + charge * 14)) * 0.35;
    const bayAlpha = 0.45 + charge * 0.55;
    drawGlow(
      ctx,
      0,
      2,
      16 + charge * 12,
      charge > 0.4 ? 'rgba(224, 231, 255, 0.95)' : 'rgba(129, 140, 248, 0.75)',
      'rgba(99, 102, 241, 0.3)',
      bayAlpha * bayPulse
    );

    const bayGrad = ctx.createLinearGradient(0, -10, 0, 14);
    bayGrad.addColorStop(0, '#312E81');
    bayGrad.addColorStop(0.5, charge > 0.35 ? '#A5B4FC' : '#6366F1');
    bayGrad.addColorStop(1, charge > 0.35 ? '#FFFFFF' : '#C7D2FE');
    ctx.fillStyle = hitFlash ? '#FFFFFF' : bayGrad;
    ctx.fillRect(-7.5, -8, 15, 20);

    // Launch deck energy ribs inside hangar bay
    ctx.strokeStyle = 'rgba(238, 242, 255, 0.65)';
    ctx.lineWidth = 1.1;
    for (let r = -4; r <= 8; r += 4) {
      ctx.beginPath();
      ctx.moveTo(-6, r);
      ctx.lineTo(6, r);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(-7.5, -8, 15, 20);
  }

  // Layer 2: Twin armored catamaran hulls (left & right pontoons)
  const hullGrad = makeMetalGrad(
    ctx,
    -24,
    -20,
    24,
    20,
    '#4338CA',
    '#1E1B4B',
    '#0F172A',
    hitFlash,
    locked
  );
  ctx.fillStyle = hullGrad;
  ctx.strokeStyle = rim;
  ctx.lineWidth = elite ? 1.9 : 1.5;

  // Left pontoon
  drawPoly(ctx, [
    [-19, -18],
    [-9, -14],
    [-8, 17],
    [-15, 20],
    [-23, 8],
    [-23, -10],
  ]);
  ctx.fill();
  ctx.stroke();

  // Right pontoon
  drawPoly(ctx, [
    [19, -18],
    [9, -14],
    [8, 17],
    [15, 20],
    [23, 8],
    [23, -10],
  ]);
  ctx.fill();
  ctx.stroke();

  // Layer 3: Upper armored command bridge connecting the twin hulls
  ctx.fillStyle = makeMetalGrad(
    ctx,
    -15,
    -18,
    15,
    -6,
    '#6366F1',
    '#312E81',
    '#1E1B4B',
    hitFlash,
    locked
  );
  drawPoly(ctx, [
    [-13, -16],
    [13, -16],
    [10, -7],
    [-10, -7],
  ]);
  ctx.fill();
  ctx.stroke();

  // Layer 4: Pontoon wingtip navigation / reactor lights + launch flare
  if (!locked) {
    ctx.fillStyle = charge > 0.35 ? '#E0E7FF' : '#A5B4FC';
    ctx.fillRect(-18.5, -6, 3, 12);
    ctx.fillRect(15.5, -6, 3, 12);
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(-4, -13, 8, 2.5);
  }
}

function drawJuggernaut(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const { time, hitFlash = false, slowed = false, elite = false, locked = false, isPreview = false } =
    opts;
  const sway = isPreview || locked ? 0 : Math.sin(time * 2.6) * 0.04;
  const throb = isPreview || locked ? 1 : 1 + Math.sin(time * 5.2) * 0.025;
  const rim = locked
    ? '#475569'
    : hitFlash
      ? '#FFFFFF'
      : elite
        ? '#FBBF24'
        : slowed
          ? '#38BDF8'
          : '#FB923C';

  ctx.save();
  ctx.rotate(sway);
  ctx.scale(throb, throb);

  // Layer 1: Two burning orange rear thruster reactors
  if (!locked) {
    const flame = 0.78 + Math.sin(time * 24) * 0.22;
    for (const rx of [-11, 11]) {
      drawGlow(ctx, rx, -22, 10, 'rgba(254, 215, 170, 0.9)', 'rgba(249, 115, 22, 0.4)', flame);
      ctx.fillStyle = '#FDBA74';
      drawPoly(ctx, [
        [rx - 3.5, -18],
        [rx + 3.5, -18],
        [rx, -26 - flame * 5],
      ]);
      ctx.fill();
    }
  }

  // Layer 2: Heavy armored side blast shields
  ctx.fillStyle = makeMetalGrad(
    ctx,
    -26,
    -14,
    26,
    14,
    '#57534E',
    '#292524',
    '#0C0A09',
    hitFlash,
    locked
  );
  ctx.strokeStyle = rim;
  ctx.lineWidth = 1.6;
  // Left heavy plate
  drawPoly(ctx, [
    [-16, -16],
    [-25, -7],
    [-24, 11],
    [-15, 17],
  ]);
  ctx.fill();
  ctx.stroke();
  // Right heavy plate
  drawPoly(ctx, [
    [16, -16],
    [25, -7],
    [24, 11],
    [15, 17],
  ]);
  ctx.fill();
  ctx.stroke();

  // Layer 3: Dual front plasma cannon barrels
  ctx.fillStyle = makeMetalGrad(
    ctx,
    0,
    8,
    0,
    25,
    '#44403C',
    '#1C1917',
    '#0C0A09',
    hitFlash,
    locked
  );
  ctx.strokeStyle = locked ? '#475569' : '#FDBA74';
  ctx.lineWidth = 1.4;
  ctx.fillRect(-14.5, 9, 6.5, 15.5);
  ctx.strokeRect(-14.5, 9, 6.5, 15.5);
  ctx.fillRect(8, 9, 6.5, 15.5);
  ctx.strokeRect(8, 9, 6.5, 15.5);
  if (!locked) {
    ctx.fillStyle = '#FED7AA';
    ctx.fillRect(-13, 21.5, 3.5, 2.5);
    ctx.fillRect(9.5, 21.5, 3.5, 2.5);
  }

  // Layer 4: Massive multi-layered trapezoid-diamond siege core chassis
  ctx.fillStyle = makeMetalGrad(
    ctx,
    0,
    -20,
    0,
    20,
    '#7C2D12',
    '#431407',
    '#1C1917',
    hitFlash,
    locked
  );
  ctx.strokeStyle = rim;
  ctx.lineWidth = elite ? 2.2 : 1.8;
  drawPoly(ctx, [
    [-12, -19],
    [12, -19],
    [20, -6],
    [18, 12],
    [8, 19],
    [-8, 19],
    [-18, 12],
    [-20, -6],
  ]);
  ctx.fill();
  ctx.stroke();

  // Inner raised steel armor carapace
  ctx.fillStyle = makeMetalGrad(
    ctx,
    -11,
    -12,
    11,
    12,
    '#EA580C',
    '#9A3412',
    '#431407',
    hitFlash,
    locked
  );
  drawPoly(ctx, [
    [-9, -11],
    [9, -11],
    [12, 0],
    [8, 10],
    [-8, 10],
    [-12, 0],
  ]);
  ctx.fill();

  // Superheated furnace reactor visor
  if (!locked) {
    drawGlow(ctx, 0, 0, 14, 'rgba(254, 243, 199, 0.85)', 'rgba(249, 115, 22, 0.35)');
  }
  ctx.fillStyle = locked ? '#475569' : hitFlash ? '#FFFFFF' : '#FEF3C7';
  drawPoly(ctx, [
    [-7, -2.5],
    [7, -2.5],
    [5, 3.5],
    [-5, 3.5],
  ]);
  ctx.fill();

  ctx.restore();
}

function drawStealth(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const { time, hitFlash = false, slowed = false, locked = false } = opts;
  ctx.save();
  const flicker = locked ? 0.6 : 0.45 + Math.sin(time * 8) * 0.15;
  ctx.globalAlpha *= hitFlash ? 1 : flicker;
  const trim = locked ? '#475569' : hitFlash ? '#FFFFFF' : slowed ? '#38BDF8' : '#94A3B8';
  ctx.fillStyle = makeMetalGrad(ctx, -14, -14, 14, 14, '#334155', '#1E293B', '#090D16', hitFlash, locked);
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.4;
  drawPoly(ctx, [[0, -16], [14, -4], [9, 14], [0, 9], [-9, 14], [-14, -4]]);
  ctx.fill();
  ctx.stroke();
  if (!locked) {
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(0, 1, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSplitter(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const { time, hitFlash = false, slowed = false, locked = false } = opts;
  ctx.save();
  const trim = locked ? '#475569' : hitFlash ? '#FFFFFF' : slowed ? '#38BDF8' : '#34D399';
  const pulse = 1 + Math.sin(time * 5) * 0.06;
  ctx.scale(pulse, pulse);
  ctx.fillStyle = makeMetalGrad(ctx, -16, -15, 16, 15, '#065F46', '#064E3B', '#022C22', hitFlash, locked);
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.6;
  for (const dir of [-1, 1]) {
    drawPoly(ctx, [[dir * 2, -14], [dir * 16, -4], [dir * 13, 13], [dir * 2, 10]]);
    ctx.fill();
    ctx.stroke();
  }
  if (!locked) {
    ctx.fillStyle = '#A7F3D0';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawJammer(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const { time, hitFlash = false, slowed = false, locked = false } = opts;
  ctx.save();
  const trim = locked ? '#475569' : hitFlash ? '#FFFFFF' : slowed ? '#38BDF8' : '#A78BFA';
  if (!locked) {
    ctx.strokeStyle = 'rgba(167,139,250,0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 15 + Math.sin(time * 6) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = makeMetalGrad(ctx, -13, -15, 13, 15, '#4C1D95', '#2E1065', '#0F0724', hitFlash, locked);
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.6;
  drawRegularPoly(ctx, 6, 14, Math.PI / 6);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = trim;
  ctx.beginPath();
  ctx.moveTo(-6, -12);
  ctx.lineTo(-9, -20);
  ctx.moveTo(6, -12);
  ctx.lineTo(9, -20);
  ctx.stroke();
  if (!locked) {
    ctx.fillStyle = '#DDD6FE';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawShieldProj(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const { time, hitFlash = false, locked = false } = opts;
  ctx.save();
  const trim = locked ? '#475569' : hitFlash ? '#FFFFFF' : '#38BDF8';
  ctx.fillStyle = makeMetalGrad(ctx, -14, -14, 14, 14, '#0369A1', '#0C4A6E', '#082F49', hitFlash, locked);
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.6;
  drawRegularPoly(ctx, 8, 14, 0);
  ctx.fill();
  ctx.stroke();
  if (!locked) {
    ctx.rotate(time * 1.6);
    ctx.strokeStyle = '#7DD3FC';
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, 19, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBerserker(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const { time, hitFlash = false, locked = false } = opts;
  ctx.save();
  const trim = locked ? '#475569' : hitFlash ? '#FFFFFF' : '#FB7185';
  const vib = locked ? 0 : Math.sin(time * 20) * 0.9;
  ctx.translate(vib, 0);
  ctx.fillStyle = makeMetalGrad(ctx, -16, -16, 16, 16, '#9F1239', '#4C0519', '#1A040A', hitFlash, locked);
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.8;
  drawPoly(ctx, [[0, -17], [15, -5], [17, 9], [8, 16], [0, 11], [-8, 16], [-17, 9], [-15, -5]]);
  ctx.fill();
  ctx.stroke();
  if (!locked) {
    ctx.fillStyle = '#FDE047';
    ctx.fillRect(-7, -3, 14, 4);
  }
  ctx.restore();
}

function drawMortar(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const { time, hitFlash = false, slowed = false, locked = false } = opts;
  ctx.save();
  const trim = locked ? '#475569' : hitFlash ? '#FFFFFF' : slowed ? '#38BDF8' : '#F97316';
  ctx.fillStyle = makeMetalGrad(ctx, -17, -15, 17, 15, '#7C2D12', '#431407', '#1C0904', hitFlash, locked);
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.roundRect(-16, -13, 32, 26, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = locked ? '#334155' : '#0F172A';
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (!locked) {
    ctx.fillStyle = '#FDBA74';
    ctx.beginPath();
    ctx.arc(0, 0, 3.5 + Math.sin(time * 6) * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawLeech(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const { time, hitFlash = false, locked = false } = opts;
  ctx.save();
  const trim = locked ? '#475569' : hitFlash ? '#FFFFFF' : '#E879F9';
  ctx.fillStyle = makeMetalGrad(ctx, -14, -16, 14, 16, '#86198F', '#4A044E', '#1E0926', hitFlash, locked);
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.6;
  drawPoly(ctx, [[0, -16], [13, 0], [8, 16], [0, 12], [-8, 16], [-13, 0]]);
  ctx.fill();
  ctx.stroke();
  if (!locked) {
    ctx.fillStyle = '#F0ABFC';
    ctx.beginPath();
    ctx.arc(0, -1, 4 + Math.sin(time * 7) * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawMirror(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const { time, hitFlash = false, locked = false } = opts;
  ctx.save();
  const trim = locked ? '#475569' : hitFlash ? '#FFFFFF' : '#E2E8F0';
  ctx.fillStyle = makeMetalGrad(ctx, -15, -16, 15, 16, '#94A3B8', '#475569', '#1E293B', hitFlash, locked);
  ctx.strokeStyle = trim;
  ctx.lineWidth = 2;
  drawPoly(ctx, [[0, -17], [15, 0], [0, 17], [-15, 0]]);
  ctx.fill();
  ctx.stroke();
  if (!locked) {
    ctx.strokeStyle = `rgba(56,189,248,${0.5 + Math.sin(time * 5) * 0.3})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-14, 14);
    ctx.lineTo(0, 19);
    ctx.lineTo(14, 14);
    ctx.stroke();
  }
  ctx.restore();
}

function drawChrono(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const { time, hitFlash = false, locked = false } = opts;
  ctx.save();
  const trim = locked ? '#475569' : hitFlash ? '#FFFFFF' : '#818CF8';
  ctx.fillStyle = makeMetalGrad(ctx, -14, -15, 14, 15, '#3730A3', '#1E1B4B', '#0B1120', hitFlash, locked);
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.6;
  drawPoly(ctx, [[-12, -14], [12, -14], [4, 0], [12, 14], [-12, 14], [-4, 0]]);
  ctx.fill();
  ctx.stroke();
  if (!locked) {
    ctx.rotate(time * 2.2);
    ctx.strokeStyle = '#C4B5FD';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI);
    ctx.stroke();
  }
  ctx.restore();
}

function drawIncubator(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const { time, hitFlash = false, locked = false } = opts;
  ctx.save();
  const trim = locked ? '#475569' : hitFlash ? '#FFFFFF' : '#4ADE80';
  const swell = 1 + Math.sin(time * 4) * 0.05;
  ctx.scale(swell, swell);
  ctx.fillStyle = makeMetalGrad(ctx, -17, -17, 17, 17, '#166534', '#14532D', '#052E16', hitFlash, locked);
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.8;
  drawRegularPoly(ctx, 7, 16, 0);
  ctx.fill();
  ctx.stroke();
  if (!locked) {
    for (let i = 0; i < 3; i++) {
      const a = time * 1.4 + (i * Math.PI * 2) / 3;
      ctx.fillStyle = '#BBF7D0';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 6, Math.sin(a) * 6, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawBreaker(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const { hitFlash = false, slowed = false, locked = false } = opts;
  ctx.save();
  const trim = locked ? '#475569' : hitFlash ? '#FFFFFF' : slowed ? '#38BDF8' : '#EF4444';
  ctx.fillStyle = makeMetalGrad(ctx, -18, -18, 18, 18, '#7F1D1D', '#450A0A', '#170404', hitFlash, locked);
  ctx.strokeStyle = trim;
  ctx.lineWidth = 2;
  drawPoly(ctx, [[-17, -15], [17, -15], [20, 4], [10, 19], [-10, 19], [-20, 4]]);
  ctx.fill();
  ctx.stroke();
  if (!locked) {
    ctx.fillStyle = '#FBBF24';
    drawPoly(ctx, [[-8, 14], [0, 21], [8, 14]]);
    ctx.fill();
  }
  ctx.restore();
}

function drawCommander(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const { time, hitFlash = false, locked = false } = opts;
  ctx.save();
  const trim = locked ? '#475569' : hitFlash ? '#FFFFFF' : '#FBBF24';
  if (!locked) {
    ctx.strokeStyle = 'rgba(251,191,36,0.42)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, 21 + Math.sin(time * 4) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.fillStyle = makeMetalGrad(ctx, -16, -18, 16, 18, '#B45309', '#78350F', '#2A1205', hitFlash, locked);
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.8;
  drawPoly(ctx, [[0, -19], [16, -6], [13, 15], [0, 18], [-13, 15], [-16, -6]]);
  ctx.fill();
  ctx.stroke();
  if (!locked) {
    ctx.fillStyle = '#FEF08A';
    drawPoly(ctx, [[-6, -5], [0, -11], [6, -5], [0, 2]]);
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Act II Enemies (Внешний Рубеж, Sectors XIX–XXXVIII)
// ---------------------------------------------------------------------------

function drawWarper(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const { time, hitFlash = false, slowed = false, locked = false } = opts;
  ctx.save();
  const trim = locked ? '#475569' : hitFlash ? '#FFFFFF' : slowed ? '#38BDF8' : '#C084FC';
  if (!locked) {
    const ghostX = Math.sin(time * 9) * 3.5;
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.strokeStyle = '#E879F9';
    ctx.lineWidth = 1.2;
    drawPoly(ctx, [[ghostX, -15], [ghostX + 13, 4], [ghostX, 13], [ghostX - 13, 4]]);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = makeMetalGrad(ctx, -13, -15, 13, 15, '#581C87', '#3B0764', '#140529', hitFlash, locked);
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.7;
  drawPoly(ctx, [[0, -16], [14, -2], [9, 14], [0, 9], [-9, 14], [-14, -2]]);
  ctx.fill();
  ctx.stroke();
  if (!locked) {
    ctx.fillStyle = '#F5D0FE';
    ctx.beginPath();
    ctx.arc(0, -2, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawParasite(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const { time, hitFlash = false, locked = false } = opts;
  ctx.save();
  const trim = locked ? '#475569' : hitFlash ? '#FFFFFF' : '#84CC16';
  const wiggle = Math.sin(time * 10) * 1.5;
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.4;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * 7, -6);
    ctx.lineTo(dir * 16, -11 + wiggle);
    ctx.moveTo(dir * 8, 2);
    ctx.lineTo(dir * 17, 5 - wiggle);
    ctx.moveTo(dir * 6, 9);
    ctx.lineTo(dir * 14, 15 + wiggle);
    ctx.stroke();
  }
  ctx.fillStyle = makeMetalGrad(ctx, -10, -12, 10, 12, '#3F6212', '#1A2E05', '#0A1402', hitFlash, locked);
  ctx.lineWidth = 1.6;
  drawPoly(ctx, [[0, -13], [10, -2], [7, 12], [-7, 12], [-10, -2]]);
  ctx.fill();
  ctx.stroke();
  if (!locked) {
    ctx.fillStyle = '#D9F99D';
    ctx.beginPath();
    ctx.arc(0, 1, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCryoDrone(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const { time, hitFlash = false, locked = false } = opts;
  ctx.save();
  const trim = locked ? '#475569' : hitFlash ? '#FFFFFF' : '#38BDF8';
  if (!locked) {
    ctx.save();
    ctx.rotate(time * 1.5);
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
    ctx.lineWidth = 1.2;
    drawRegularPoly(ctx, 6, 17, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = makeMetalGrad(ctx, -13, -13, 13, 13, '#0284C7', '#0C4A6E', '#082F49', hitFlash, locked);
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.6;
  drawRegularPoly(ctx, 6, 13, Math.PI / 6);
  ctx.fill();
  ctx.stroke();
  if (!locked) {
    ctx.fillStyle = '#E0F2FE';
    drawPoly(ctx, [[0, -7], [5, 0], [0, 7], [-5, 0]]);
    ctx.fill();
  }
  ctx.restore();
}

function drawSiphon(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const { time, hitFlash = false, locked = false } = opts;
  ctx.save();
  const trim = locked ? '#475569' : hitFlash ? '#FFFFFF' : '#E879F9';
  if (!locked) {
    const r = 18 - ((time * 14) % 8);
    ctx.strokeStyle = 'rgba(232, 121, 249, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = makeMetalGrad(ctx, -14, -14, 14, 14, '#701A75', '#4A044E', '#1A051E', hitFlash, locked);
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.7;
  drawPoly(ctx, [[-12, -12], [0, -6], [12, -12], [14, 6], [0, 15], [-14, 6]]);
  ctx.fill();
  ctx.stroke();
  if (!locked) {
    ctx.fillStyle = '#F5D0FE';
    ctx.beginPath();
    ctx.arc(0, 2, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRammer(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const { hitFlash = false, slowed = false, locked = false } = opts;
  ctx.save();
  const trim = locked ? '#475569' : hitFlash ? '#FFFFFF' : slowed ? '#38BDF8' : '#F97316';
  ctx.fillStyle = makeMetalGrad(ctx, -16, -16, 16, 16, '#9A3412', '#431407', '#1C0802', hitFlash, locked);
  ctx.strokeStyle = trim;
  ctx.lineWidth = 2;
  drawPoly(ctx, [[-15, -14], [15, -14], [18, 2], [0, 20], [-18, 2]]);
  ctx.fill();
  ctx.stroke();
  if (!locked) {
    ctx.fillStyle = '#FDBA74';
    drawPoly(ctx, [[-8, 3], [0, 15], [8, 3]]);
    ctx.fill();
    ctx.fillStyle = '#FB7185';
    ctx.fillRect(-11, -17, 5, 3);
    ctx.fillRect(6, -17, 5, 3);
  }
  ctx.restore();
}

function drawReflector(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const { time, hitFlash = false, locked = false, reflectActive = false } = opts;
  ctx.save();
  const trim = locked ? '#475569' : hitFlash ? '#FFFFFF' : reflectActive ? '#FB923C' : '#FBBF24';
  ctx.fillStyle = makeMetalGrad(ctx, -14, -14, 14, 14, '#64748B', '#334155', '#0F172A', hitFlash, locked);
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.8;
  drawRegularPoly(ctx, 8, 14, Math.PI / 8);
  ctx.fill();
  ctx.stroke();
  if (!locked && (reflectActive || opts.isPreview)) {
    ctx.strokeStyle = `rgba(251, 146, 60, ${0.65 + Math.sin(time * 10) * 0.3})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 19, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }
  if (!locked) {
    ctx.fillStyle = '#FEF08A';
    drawPoly(ctx, [[0, -6], [6, 0], [0, 6], [-6, 0]]);
    ctx.fill();
  }
  ctx.restore();
}

function drawBroodQueen(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const { time, hitFlash = false, locked = false } = opts;
  ctx.save();
  const trim = locked ? '#475569' : hitFlash ? '#FFFFFF' : '#D946EF';
  const pulse = 1 + Math.sin(time * 4.5) * 0.05;
  ctx.scale(pulse, pulse);
  ctx.fillStyle = makeMetalGrad(ctx, -19, -18, 19, 18, '#86198F', '#4A044E', '#17041D', hitFlash, locked);
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.9;
  drawPoly(ctx, [[0, -19], [18, -7], [16, 12], [0, 19], [-16, 12], [-18, -7]]);
  ctx.fill();
  ctx.stroke();
  if (!locked) {
    for (const [ox, oy] of [[-7, -2], [7, -2], [0, 7]]) {
      ctx.fillStyle = '#F0ABFC';
      ctx.beginPath();
      ctx.arc(ox, oy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawLinker(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const { time, hitFlash = false, locked = false } = opts;
  ctx.save();
  const trim = locked ? '#475569' : hitFlash ? '#FFFFFF' : '#2DD4BF';
  ctx.fillStyle = makeMetalGrad(ctx, -14, -14, 14, 14, '#0F766E', '#115E59', '#042F2E', hitFlash, locked);
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.7;
  drawPoly(ctx, [[-14, 0], [-4, -14], [4, -14], [14, 0], [4, 14], [-4, 14]]);
  ctx.fill();
  ctx.stroke();
  if (!locked) {
    ctx.rotate(time * 2);
    ctx.strokeStyle = '#99F6E4';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(10, 0);
    ctx.stroke();
    ctx.fillStyle = '#5EEAD4';
    ctx.beginPath();
    ctx.arc(-6, 0, 2.5, 0, Math.PI * 2);
    ctx.arc(6, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawVolatile(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const { time, hitFlash = false, locked = false } = opts;
  ctx.save();
  const trim = locked ? '#475569' : hitFlash ? '#FFFFFF' : '#FB7185';
  const pulse = 1 + Math.sin(time * 12) * 0.08;
  ctx.scale(pulse, pulse);
  ctx.fillStyle = makeMetalGrad(ctx, -14, -14, 14, 14, '#9F1239', '#4C0519', '#1F030A', hitFlash, locked);
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.8;
  drawRegularPoly(ctx, 5, 14, Math.PI / 2);
  ctx.fill();
  ctx.stroke();
  if (!locked) {
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawNexusGuard(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const { time, hitFlash = false, locked = false } = opts;
  ctx.save();
  const trim = locked ? '#475569' : hitFlash ? '#FFFFFF' : '#FDE047';
  if (!locked) {
    ctx.save();
    ctx.rotate(-time * 1.2);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 1.5;
    drawRegularPoly(ctx, 6, 20, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = makeMetalGrad(ctx, -16, -18, 16, 18, '#3730A3', '#1E1B4B', '#090D1F', hitFlash, locked);
  ctx.strokeStyle = trim;
  ctx.lineWidth = 2;
  drawPoly(ctx, [[0, -18], [16, -6], [14, 14], [0, 19], [-14, 14], [-16, -6]]);
  ctx.fill();
  ctx.stroke();
  if (!locked) {
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(-7, -3, 14, 5);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Sector Bosses (Multi-part + Rotating Rings + Dramatic Phase 2)
// ---------------------------------------------------------------------------

interface BossTheme {
  hullTop: string;
  hullMid: string;
  hullBot: string;
  trim: string;
  ring: string;
  coreOuter: string;
  coreInner: string;
  wingAccent: string;
}

const BOSS_THEMES: Record<string, BossTheme> = {
  boss_perimeter: {
    hullTop: '#881337',
    hullMid: '#4C0519',
    hullBot: '#1E0A14',
    trim: '#FB7185',
    ring: '#F43F5E',
    coreOuter: '#F43F5E',
    coreInner: '#FEF08A',
    wingAccent: '#FDA4AF',
  },
  boss_engineer: {
    hullTop: '#701A75',
    hullMid: '#4A044E',
    hullBot: '#1E0926',
    trim: '#E879F9',
    ring: '#22D3EE',
    coreOuter: '#D946EF',
    coreInner: '#A5F3FC',
    wingAccent: '#38BDF8',
  },
  boss_core: {
    hullTop: '#991B1B',
    hullMid: '#450A0A',
    hullBot: '#1A0707',
    trim: '#EF4444',
    ring: '#FBBF24',
    coreOuter: '#F59E0B',
    coreInner: '#FEFCE8',
    wingAccent: '#FBBF24',
  },
  boss_cryo: {
    hullTop: '#0369A1',
    hullMid: '#0C4A6E',
    hullBot: '#082F49',
    trim: '#38BDF8',
    ring: '#7DD3FC',
    coreOuter: '#0EA5E9',
    coreInner: '#F0F9FF',
    wingAccent: '#BAE6FD',
  },
  boss_architect: {
    hullTop: '#047857',
    hullMid: '#064E3B',
    hullBot: '#022C22',
    trim: '#FBBF24',
    ring: '#34D399',
    coreOuter: '#10B981',
    coreInner: '#FEF3C7',
    wingAccent: '#6EE7B7',
  },
  boss_void: {
    hullTop: '#4C1D95',
    hullMid: '#1E1B4B',
    hullBot: '#09061A',
    trim: '#C084FC',
    ring: '#F59E0B',
    coreOuter: '#F43F5E',
    coreInner: '#FEF08A',
    wingAccent: '#E879F9',
  },
  boss_helios: {
    hullTop: '#B45309',
    hullMid: '#431407',
    hullBot: '#1C0904',
    trim: '#F59E0B',
    ring: '#FB923C',
    coreOuter: '#F97316',
    coreInner: '#FEF9C3',
    wingAccent: '#FDE047',
  },
  boss_omega: {
    hullTop: '#3730A3',
    hullMid: '#1E1B4B',
    hullBot: '#0B1120',
    trim: '#F472B6',
    ring: '#2DD4BF',
    coreOuter: '#14B8A6',
    coreInner: '#FEF08A',
    wingAccent: '#5EEAD4',
  },
  boss_prism: {
    hullTop: '#1D4ED8',
    hullMid: '#172554',
    hullBot: '#0B1330',
    trim: '#38BDF8',
    ring: '#60A5FA',
    coreOuter: '#3B82F6',
    coreInner: '#F0F9FF',
    wingAccent: '#93C5FD',
  },
  boss_singularity: {
    hullTop: '#581C87',
    hullMid: '#2E1065',
    hullBot: '#090414',
    trim: '#F43F5E',
    ring: '#FBBF24',
    coreOuter: '#F43F5E',
    coreInner: '#FEF08A',
    wingAccent: '#FBBF24',
  },
  boss_magnetar: {
    hullTop: '#0E7490',
    hullMid: '#164E63',
    hullBot: '#061B26',
    trim: '#22D3EE',
    ring: '#67E8F9',
    coreOuter: '#06B6D4',
    coreInner: '#ECFEFF',
    wingAccent: '#38BDF8',
  },
  boss_hydra: {
    hullTop: '#166534',
    hullMid: '#14532D',
    hullBot: '#051A0F',
    trim: '#4ADE80',
    ring: '#86EFAC',
    coreOuter: '#22C55E',
    coreInner: '#DCFCE7',
    wingAccent: '#A3E635',
  },
  boss_crimson: {
    hullTop: '#9F1239',
    hullMid: '#4C0519',
    hullBot: '#1A040A',
    trim: '#FB7185',
    ring: '#F97316',
    coreOuter: '#E11D48',
    coreInner: '#FEF08A',
    wingAccent: '#FB923C',
  },
  boss_chronos: {
    hullTop: '#4338CA',
    hullMid: '#1E1B4B',
    hullBot: '#0A0920',
    trim: '#A78BFA',
    ring: '#FBBF24',
    coreOuter: '#818CF8',
    coreInner: '#FEF9C3',
    wingAccent: '#C4B5FD',
  },
  boss_eternity: {
    hullTop: '#3B0764',
    hullMid: '#1E0836',
    hullBot: '#070410',
    trim: '#FDE047',
    ring: '#F43F5E',
    coreOuter: '#FACC15',
    coreInner: '#FFFFFF',
    wingAccent: '#FDE047',
  },
  boss_vulcan: {
    hullTop: '#9A3412',
    hullMid: '#431407',
    hullBot: '#1C0802',
    trim: '#F97316',
    ring: '#FBBF24',
    coreOuter: '#EA580C',
    coreInner: '#FEF3C7',
    wingAccent: '#FB923C',
  },
  boss_stormbird: {
    hullTop: '#0284C7',
    hullMid: '#0C4A6E',
    hullBot: '#061B2B',
    trim: '#38BDF8',
    ring: '#A78BFA',
    coreOuter: '#0EA5E9',
    coreInner: '#E0F2FE',
    wingAccent: '#7DD3FC',
  },
  boss_matriarch: {
    hullTop: '#86198F',
    hullMid: '#4A044E',
    hullBot: '#18021D',
    trim: '#E879F9',
    ring: '#F472B6',
    coreOuter: '#D946EF',
    coreInner: '#FAE8FF',
    wingAccent: '#F0ABFC',
  },
  boss_corrosion_hydra: {
    hullTop: '#3F6212',
    hullMid: '#1A2E05',
    hullBot: '#0A1402',
    trim: '#84CC16',
    ring: '#4ADE80',
    coreOuter: '#65A30D',
    coreInner: '#ECFCCB',
    wingAccent: '#A3E635',
  },
  boss_magnet_colossus: {
    hullTop: '#0E7490',
    hullMid: '#164E63',
    hullBot: '#051E26',
    trim: '#22D3EE',
    ring: '#F43F5E',
    coreOuter: '#06B6D4',
    coreInner: '#ECFEFF',
    wingAccent: '#67E8F9',
  },
  boss_arsenal: {
    hullTop: '#9F1239',
    hullMid: '#4C0519',
    hullBot: '#1F030B',
    trim: '#FB7185',
    ring: '#FBBF24',
    coreOuter: '#E11D48',
    coreInner: '#FFE4E6',
    wingAccent: '#FDA4AF',
  },
  boss_chronos_x: {
    hullTop: '#4338CA',
    hullMid: '#1E1B4B',
    hullBot: '#0B0924',
    trim: '#A78BFA',
    ring: '#38BDF8',
    coreOuter: '#6366F1',
    coreInner: '#EEF2FF',
    wingAccent: '#C4B5FD',
  },
  boss_megaconveyor: {
    hullTop: '#B45309',
    hullMid: '#451A03',
    hullBot: '#1A0901',
    trim: '#F59E0B',
    ring: '#94A3B8',
    coreOuter: '#D97706',
    coreInner: '#FEF3C7',
    wingAccent: '#FCD34D',
  },
  boss_stardevourer: {
    hullTop: '#7C2D12',
    hullMid: '#2D0A04',
    hullBot: '#090205',
    trim: '#FB923C',
    ring: '#FDE047',
    coreOuter: '#F97316',
    coreInner: '#FFFFFF',
    wingAccent: '#FBBF24',
  },
  boss_nexus_abs: {
    hullTop: '#312E81',
    hullMid: '#1E1B4B',
    hullBot: '#030712',
    trim: '#FDE047',
    ring: '#2DD4BF',
    coreOuter: '#FACC15',
    coreInner: '#FFFFFF',
    wingAccent: '#5EEAD4',
  },
  // Act II Bosses (Sectors XIX–XXXVIII)
  boss_ice_leviathan: {
    hullTop: '#0284C7',
    hullMid: '#0C4A6E',
    hullBot: '#041A29',
    trim: '#7DD3FC',
    ring: '#38BDF8',
    coreOuter: '#0EA5E9',
    coreInner: '#F0F9FF',
    wingAccent: '#BAE6FD',
  },
  boss_phantom_dreadnought: {
    hullTop: '#581C87',
    hullMid: '#3B0764',
    hullBot: '#0F041F',
    trim: '#C084FC',
    ring: '#E879F9',
    coreOuter: '#A855F7',
    coreInner: '#FAE8FF',
    wingAccent: '#D8B4FE',
  },
  boss_mirror_emperor: {
    hullTop: '#64748B',
    hullMid: '#334155',
    hullBot: '#0F172A',
    trim: '#F8FAFC',
    ring: '#38BDF8',
    coreOuter: '#E2E8F0',
    coreInner: '#FFFFFF',
    wingAccent: '#7DD3FC',
  },
  boss_energy_devourer: {
    hullTop: '#86198F',
    hullMid: '#4A044E',
    hullBot: '#19021C',
    trim: '#E879F9',
    ring: '#F43F5E',
    coreOuter: '#D946EF',
    coreInner: '#FEF08A',
    wingAccent: '#F0ABFC',
  },
  boss_titan_rammer: {
    hullTop: '#9A3412',
    hullMid: '#431407',
    hullBot: '#1C0802',
    trim: '#F97316',
    ring: '#FB7185',
    coreOuter: '#EA580C',
    coreInner: '#FEF08A',
    wingAccent: '#FDBA74',
  },
  boss_swarm_smith: {
    hullTop: '#3F6212',
    hullMid: '#1A2E05',
    hullBot: '#081202',
    trim: '#84CC16',
    ring: '#4ADE80',
    coreOuter: '#65A30D',
    coreInner: '#ECFCCB',
    wingAccent: '#BEF264',
  },
  boss_triple_singularity: {
    hullTop: '#7F1D1D',
    hullMid: '#3B0764',
    hullBot: '#090212',
    trim: '#F43F5E',
    ring: '#C084FC',
    coreOuter: '#E11D48',
    coreInner: '#FEF08A',
    wingAccent: '#F472B6',
  },
  boss_entropy_lord: {
    hullTop: '#3730A3',
    hullMid: '#1E1B4B',
    hullBot: '#070618',
    trim: '#818CF8',
    ring: '#F43F5E',
    coreOuter: '#6366F1',
    coreInner: '#E0E7FF',
    wingAccent: '#A5B4FC',
  },
  boss_high_inquisitor: {
    hullTop: '#B45309',
    hullMid: '#451A03',
    hullBot: '#180901',
    trim: '#FBBF24',
    ring: '#FDE047',
    coreOuter: '#F59E0B',
    coreInner: '#FFFFFF',
    wingAccent: '#FEF08A',
  },
  boss_primal_source: {
    hullTop: '#4C1D95',
    hullMid: '#1E1B4B',
    hullBot: '#030712',
    trim: '#FDE047',
    ring: '#2DD4BF',
    coreOuter: '#FACC15',
    coreInner: '#FFFFFF',
    wingAccent: '#5EEAD4',
  },
  // Act III bosses (5.0 "За Пределом")
  boss_rift_sentinel: {
    hullTop: '#0369A1',
    hullMid: '#082F49',
    hullBot: '#020617',
    trim: '#38BDF8',
    ring: '#E0F2FE',
    coreOuter: '#0EA5E9',
    coreInner: '#FFFFFF',
    wingAccent: '#7DD3FC',
  },
  boss_quantum_hydra: {
    hullTop: '#047857',
    hullMid: '#064E3B',
    hullBot: '#022C22',
    trim: '#34D399',
    ring: '#2DD4BF',
    coreOuter: '#10B981',
    coreInner: '#ECFDF5',
    wingAccent: '#6EE7B7',
  },
  boss_void_empress: {
    hullTop: '#6D28D9',
    hullMid: '#2E1065',
    hullBot: '#0F0720',
    trim: '#C084FC',
    ring: '#E879F9',
    coreOuter: '#A855F7',
    coreInner: '#FAF5FF',
    wingAccent: '#D8B4FE',
  },
  boss_tachyon_titan: {
    hullTop: '#0E7490',
    hullMid: '#164E63',
    hullBot: '#083344',
    trim: '#22D3EE',
    ring: '#FDE047',
    coreOuter: '#06B6D4',
    coreInner: '#ECFEFF',
    wingAccent: '#67E8F9',
  },
  boss_astral_weaver: {
    hullTop: '#4338CA',
    hullMid: '#1E1B4B',
    hullBot: '#0B0924',
    trim: '#A78BFA',
    ring: '#818CF8',
    coreOuter: '#6366F1',
    coreInner: '#EEF2FF',
    wingAccent: '#C4B5FD',
  },
  boss_entropy_engine: {
    hullTop: '#C2410C',
    hullMid: '#431407',
    hullBot: '#1A0703',
    trim: '#FB923C',
    ring: '#F97316',
    coreOuter: '#EA580C',
    coreInner: '#FFF7ED',
    wingAccent: '#FDBA74',
  },
  boss_eclipse_monarch: {
    hullTop: '#92400E',
    hullMid: '#291006',
    hullBot: '#0C0402',
    trim: '#FBBF24',
    ring: '#FB7185',
    coreOuter: '#F59E0B',
    coreInner: '#FEFCE8',
    wingAccent: '#FDE68A',
  },
  boss_omega_prime: {
    hullTop: '#9D174D',
    hullMid: '#500724',
    hullBot: '#1A020C',
    trim: '#F472B6',
    ring: '#FDE047',
    coreOuter: '#EC4899',
    coreInner: '#FDF2F8',
    wingAccent: '#F9A8D4',
  },
  boss_reality_eater: {
    hullTop: '#86198F',
    hullMid: '#3B0764',
    hullBot: '#0E021C',
    trim: '#E879F9',
    ring: '#38BDF8',
    coreOuter: '#D946EF',
    coreInner: '#FFFFFF',
    wingAccent: '#F0ABFC',
  },
  boss_beyond_absolute: {
    hullTop: '#312E81',
    hullMid: '#17153B',
    hullBot: '#020617',
    trim: '#FDE047',
    ring: '#2DD4BF',
    coreOuter: '#FACC15',
    coreInner: '#FFFFFF',
    wingAccent: '#5EEAD4',
  },
  // Act IV Bosses (XLIX–LVIII)
  boss_abyss_warden: {
    hullTop: '#0369A1',
    hullMid: '#0C4A6E',
    hullBot: '#020617',
    trim: '#38BDF8',
    ring: '#22D3EE',
    coreOuter: '#0EA5E9',
    coreInner: '#E0F2FE',
    wingAccent: '#7DD3FC',
  },
  boss_astral_seraph: {
    hullTop: '#164E63',
    hullMid: '#083344',
    hullBot: '#020617',
    trim: '#22D3EE',
    ring: '#FDE047',
    coreOuter: '#06B6D4',
    coreInner: '#ECFEFF',
    wingAccent: '#67E8F9',
  },
  boss_gravity_archon: {
    hullTop: '#581C87',
    hullMid: '#3B0764',
    hullBot: '#090218',
    trim: '#A855F7',
    ring: '#38BDF8',
    coreOuter: '#9333EA',
    coreInner: '#FAF5FF',
    wingAccent: '#C084FC',
  },
  boss_dark_forge_titan: {
    hullTop: '#7C2D12',
    hullMid: '#431407',
    hullBot: '#0C0A09',
    trim: '#F97316',
    ring: '#FACC15',
    coreOuter: '#EA580C',
    coreInner: '#FEF3C7',
    wingAccent: '#FB923C',
  },
  boss_prism_sovereign: {
    hullTop: '#1D4ED8',
    hullMid: '#1E3A8A',
    hullBot: '#020617',
    trim: '#60A5FA',
    ring: '#E879F9',
    coreOuter: '#3B82F6',
    coreInner: '#EFF6FF',
    wingAccent: '#93C5FD',
  },
  boss_pulsar_leviathan: {
    hullTop: '#0F766E',
    hullMid: '#134E4A',
    hullBot: '#020617',
    trim: '#2DD4BF',
    ring: '#38BDF8',
    coreOuter: '#14B8A6',
    coreInner: '#F0FDFA',
    wingAccent: '#5EEAD4',
  },
  boss_chrono_nemesis: {
    hullTop: '#6B21A8',
    hullMid: '#3B0764',
    hullBot: '#090218',
    trim: '#C084FC',
    ring: '#FDE047',
    coreOuter: '#A855F7',
    coreInner: '#FFFFFF',
    wingAccent: '#E9D5FF',
  },
  boss_crimson_behemoth: {
    hullTop: '#9F1239',
    hullMid: '#4C0519',
    hullBot: '#090208',
    trim: '#FB7185',
    ring: '#FDE047',
    coreOuter: '#F43F5E',
    coreInner: '#FFF1F2',
    wingAccent: '#FDA4AF',
  },
  boss_supernova_avatar: {
    hullTop: '#B45309',
    hullMid: '#451A03',
    hullBot: '#090402',
    trim: '#FBBF24',
    ring: '#FB7185',
    coreOuter: '#F59E0B',
    coreInner: '#FFFFFF',
    wingAccent: '#FDE68A',
  },
  boss_eternal_horizon: {
    hullTop: '#312E81',
    hullMid: '#0F172A',
    hullBot: '#020617',
    trim: '#FDE047',
    ring: '#38BDF8',
    coreOuter: '#FACC15',
    coreInner: '#FFFFFF',
    wingAccent: '#7DD3FC',
  },
  boss_astral_colossus: {
    hullTop: '#1E3A8A',
    hullMid: '#0F172A',
    hullBot: '#020617',
    trim: '#38BDF8',
    ring: '#A78BFA',
    coreOuter: '#22D3EE',
    coreInner: '#FFFFFF',
    wingAccent: '#BAE6FD',
  },
  boss_rift_overlord: {
    hullTop: '#881337',
    hullMid: '#1E1B4B',
    hullBot: '#020617',
    trim: '#F43F5E',
    ring: '#FDE047',
    coreOuter: '#FB7185',
    coreInner: '#FFFFFF',
    wingAccent: '#FDE047',
  },
};

function drawBossModel(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const {
    type,
    time,
    hitFlash = false,
    slowed = false,
    bossPhase = 1,
    locked = false,
  } = opts;

  const baseTheme = BOSS_THEMES[type] || BOSS_THEMES.boss_perimeter;
  const p2 = bossPhase >= 2 && !locked;
  const p3 = bossPhase === 3 && !locked;
  const rot = time * (p3 ? 2.45 : p2 ? 1.85 : 0.72);
  const pulse = 0.8 + Math.sin(time * (p3 ? 13 : p2 ? 10 : 4.2)) * 0.2;

  const trimCol = locked
    ? '#475569'
    : hitFlash
      ? '#FFFFFF'
      : slowed
        ? '#38BDF8'
        : p3
          ? '#FB7185'
          : p2
            ? '#FDE047'
            : baseTheme.trim;
  const ringCol = locked ? '#334155' : p3 ? '#FDE047' : p2 ? '#FB7185' : baseTheme.ring;
  const hullFill = makeMetalGrad(
    ctx,
    -32,
    -34,
    32,
    34,
    p2 ? '#991B1B' : baseTheme.hullTop,
    p2 ? '#450A0A' : baseTheme.hullMid,
    baseTheme.hullBot,
    hitFlash,
    locked
  );

  // Layer 0: Phase 2 overheated threat aura & outer defensive rotating rings
  if (!locked) {
    drawGlow(
      ctx,
      0,
      0,
      p2 ? 58 : 46,
      p2 ? 'rgba(244, 63, 94, 0.42)' : 'rgba(148, 163, 184, 0.16)',
      p2 ? 'rgba(245, 158, 11, 0.18)' : 'rgba(15, 23, 42, 0)',
      pulse
    );
  }

  // Outer rotating defensive ring system (tailored per boss)
  ctx.save();
  ctx.rotate(rot);
  ctx.strokeStyle = ringCol;
  ctx.globalAlpha = locked ? 0.4 : p2 ? 0.9 : 0.65;
  ctx.lineWidth = p2 ? 2.4 : 1.7;

  if (
    type === 'boss_engineer' ||
    type === 'boss_omega' ||
    type === 'boss_chronos' ||
    type === 'boss_abyss_warden' ||
    type === 'boss_prism_sovereign' ||
    type === 'boss_chrono_nemesis'
  ) {
    const sides =
      type === 'boss_omega' || type === 'boss_prism_sovereign'
        ? 6
        : type === 'boss_chronos' || type === 'boss_chrono_nemesis'
          ? 8
          : 4;
    drawRegularPoly(ctx, sides, 43, 0);
    ctx.stroke();
    ctx.rotate(-rot * 2.1);
    ctx.strokeStyle = locked ? '#475569' : baseTheme.trim;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([8, 6]);
    drawRegularPoly(ctx, sides, 35, Math.PI / sides);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (
    type === 'boss_prism' ||
    type === 'boss_cryo' ||
    type === 'boss_magnetar' ||
    type === 'boss_gravity_archon' ||
    type === 'boss_pulsar_leviathan'
  ) {
    ctx.setLineDash([12, 7]);
    drawRegularPoly(
      ctx,
      type === 'boss_prism'
        ? 4
        : type === 'boss_magnetar' || type === 'boss_gravity_archon'
          ? 8
          : 6,
      43,
      Math.PI / 6
    );
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    // Segmented orbital shield arcs
    const arcs =
      type === 'boss_singularity' ||
      type === 'boss_helios' ||
      type === 'boss_eternity' ||
      type === 'boss_crimson' ||
      type === 'boss_astral_seraph' ||
      type === 'boss_dark_forge_titan' ||
      type === 'boss_crimson_behemoth' ||
      type === 'boss_supernova_avatar' ||
      type === 'boss_eternal_horizon' ||
      type === 'boss_astral_colossus' ||
      type === 'boss_rift_overlord'
        ? 4
        : 3;
    const arcR =
      type === 'boss_singularity' ||
      type === 'boss_eternity' ||
      type === 'boss_eternal_horizon' ||
      type === 'boss_rift_overlord'
        ? 46
        : 40;
    const span = (Math.PI * 2) / arcs;
    for (let i = 0; i < arcs; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, arcR, i * span + 0.18, (i + 1) * span - 0.18);
      ctx.stroke();
    }
    if (
      p2 ||
      type === 'boss_singularity' ||
      type === 'boss_void' ||
      type === 'boss_eternity' ||
      type === 'boss_hydra' ||
      type === 'boss_eternal_horizon' ||
      type === 'boss_supernova_avatar' ||
      type === 'boss_astral_colossus' ||
      type === 'boss_rift_overlord'
    ) {
      ctx.rotate(-rot * 2.2);
      ctx.strokeStyle = locked ? '#475569' : type === 'boss_hydra' ? '#4ADE80' : '#FBBF24';
      ctx.lineWidth = 1.3;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, arcR - 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  ctx.restore();

  // Layer 1: Detached / extended armored side wings & turret pods
  const wingFill = makeMetalGrad(
    ctx,
    -44,
    -18,
    44,
    18,
    '#334155',
    '#1E293B',
    '#0F172A',
    hitFlash,
    locked
  );
  ctx.fillStyle = wingFill;
  ctx.strokeStyle = trimCol;
  ctx.lineWidth = 1.6;

  if (
    type === 'boss_perimeter' ||
    type === 'boss_core' ||
    type === 'boss_crimson' ||
    type === 'boss_dark_forge_titan' ||
    type === 'boss_crimson_behemoth'
  ) {
    // Twin massive side siege cannons + wing shields
    for (const dir of [-1, 1]) {
      drawPoly(ctx, [
        [dir * 22, -20],
        [dir * 42, -10],
        [dir * 40, 14],
        [dir * 24, 22],
      ]);
      ctx.fill();
      ctx.stroke();
      // Forward barrel
      ctx.fillRect(dir > 0 ? 27 : -34, 14, 7, 17);
      ctx.strokeRect(dir > 0 ? 27 : -34, 14, 7, 17);
      if (!locked) {
        ctx.fillStyle = baseTheme.wingAccent;
        ctx.fillRect(dir > 0 ? 29 : -32, 26, 3, 4);
        ctx.fillStyle = wingFill;
      }
    }
  } else if (
    type === 'boss_engineer' ||
    type === 'boss_architect' ||
    type === 'boss_hydra' ||
    type === 'boss_magnetar' ||
    type === 'boss_abyss_warden' ||
    type === 'boss_gravity_archon' ||
    type === 'boss_chrono_nemesis'
  ) {
    // Floating hovering turret drone pods flanking the boss
    const hover = Math.sin(time * 4) * 3;
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(dir * 38, -2 + dir * hover);
      drawPoly(ctx, [
        [0, -13],
        [8, 0],
        [0, 13],
        [-8, 0],
      ]);
      ctx.fill();
      ctx.stroke();
      if (!locked) {
        ctx.fillStyle = baseTheme.wingAccent;
        ctx.beginPath();
        ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = wingFill;
      }
      ctx.restore();
    }
  } else {
    // Swept angular armored dreadnought wings for Cryo, Void, Helios, Omega, Prism, Singularity, Chronos, Eternity
    for (const dir of [-1, 1]) {
      drawPoly(ctx, [
        [dir * 18, -24],
        [dir * 44, -14],
        [dir * 36, 4],
        [dir * 42, 18],
        [dir * 20, 24],
      ]);
      ctx.fill();
      ctx.stroke();
      if (!locked) {
        ctx.strokeStyle = baseTheme.wingAccent;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(dir * 25, -14);
        ctx.lineTo(dir * 36, -9);
        ctx.lineTo(dir * 30, 14);
        ctx.stroke();
        ctx.strokeStyle = trimCol;
        ctx.lineWidth = 1.6;
      }
    }
  }

  // Layer 2: Primary beveled armored citadel hull (distinct silhouettes per boss)
  ctx.fillStyle = hullFill;
  ctx.strokeStyle = trimCol;
  ctx.lineWidth = p2 ? 2.4 : 2.0;

  if (
    type === 'boss_perimeter' ||
    type === 'boss_crimson' ||
    type === 'boss_dark_forge_titan' ||
    type === 'boss_crimson_behemoth'
  ) {
    drawPoly(ctx, [
      [-24, -28],
      [24, -28],
      [31, 0],
      [21, 30],
      [0, 35],
      [-21, 30],
      [-31, 0],
    ]);
  } else if (
    type === 'boss_engineer' ||
    type === 'boss_architect' ||
    type === 'boss_prism' ||
    type === 'boss_magnetar' ||
    type === 'boss_abyss_warden' ||
    type === 'boss_prism_sovereign' ||
    type === 'boss_gravity_archon'
  ) {
    drawPoly(ctx, [
      [0, -34],
      [26, -12],
      [30, 4],
      [18, 28],
      [0, 36],
      [-18, 28],
      [-30, 4],
      [-26, -12],
    ]);
  } else if (
    type === 'boss_helios' ||
    type === 'boss_singularity' ||
    type === 'boss_eternity' ||
    type === 'boss_astral_seraph' ||
    type === 'boss_supernova_avatar' ||
    type === 'boss_eternal_horizon' ||
    type === 'boss_astral_colossus' ||
    type === 'boss_rift_overlord'
  ) {
    // Crowned 8-point star battleship hull
    const pts: [number, number][] = [];
    for (let k = 0; k < 16; k++) {
      const a = (Math.PI / 8) * k - Math.PI / 2;
      const rad =
        k % 2 === 0
          ? type === 'boss_eternity' ||
            type === 'boss_eternal_horizon' ||
            type === 'boss_rift_overlord'
            ? 37
            : 35
          : 22;
      pts.push([Math.cos(a) * rad, Math.sin(a) * rad]);
    }
    drawPoly(ctx, pts);
  } else {
    // Hexagonal / heptagonal / octagonal citadel (core, cryo, void, omega, hydra, chronos, act4)
    const sides =
      type === 'boss_void'
        ? 7
        : type === 'boss_chronos' || type === 'boss_chrono_nemesis'
          ? 8
          : 6;
    drawRegularPoly(ctx, sides, 32, -Math.PI / 2);
  }
  ctx.fill();
  ctx.stroke();

  // Inner layered armor carapace & panel seams
  ctx.fillStyle = makeMetalGrad(
    ctx,
    -18,
    -18,
    18,
    18,
    '#334155',
    '#1E293B',
    '#090D1A',
    hitFlash,
    locked
  );
  ctx.strokeStyle = locked ? '#334155' : 'rgba(248, 250, 252, 0.22)';
  ctx.lineWidth = 1.2;
  drawPoly(ctx, [
    [0, -21],
    [19, -7],
    [15, 16],
    [0, 23],
    [-15, 16],
    [-19, -7],
  ]);
  ctx.fill();
  ctx.stroke();

  // Layer 3: Phase 2 glowing hull cracks across the armor
  if (p2 && !hitFlash) {
    drawHullCracks(ctx, 1.15, time);
  }

  // Layer 4: Boss Energy Core / Visor + Bloom
  if (!locked) {
    drawGlow(
      ctx,
      0,
      0,
      p2 ? 26 : 20,
      p2 ? 'rgba(254, 240, 138, 0.92)' : baseTheme.coreInner,
      baseTheme.coreOuter,
      0.75 * pulse
    );
  }

  if (
    type === 'boss_perimeter' ||
    type === 'boss_crimson' ||
    type === 'boss_dark_forge_titan' ||
    type === 'boss_crimson_behemoth'
  ) {
    // Heavy cyber-visor bar
    ctx.fillStyle = locked ? '#334155' : hitFlash ? '#FFFFFF' : '#F43F5E';
    ctx.fillRect(-15, -7, 30, 12);
    ctx.fillStyle = locked ? '#475569' : '#FEF08A';
    ctx.fillRect(-11, -3, 22, 4.5);
  } else if (
    type === 'boss_singularity' ||
    type === 'boss_eternity' ||
    type === 'boss_gravity_archon' ||
    type === 'boss_eternal_horizon' ||
    type === 'boss_astral_colossus' ||
    type === 'boss_rift_overlord'
  ) {
    // Pitch-black gravitational / eternity singularity core rimmed in scorching gold
    ctx.fillStyle = locked ? '#1E293B' : '#05020A';
    ctx.strokeStyle = locked ? '#475569' : p2 ? '#F43F5E' : '#FDE047';
    ctx.lineWidth =
      type === 'boss_eternity' ||
      type === 'boss_eternal_horizon' ||
      type === 'boss_rift_overlord'
        ? 3.1
        : 2.8;
    ctx.beginPath();
    ctx.arc(
      0,
      0,
      type === 'boss_eternity' ||
        type === 'boss_eternal_horizon' ||
        type === 'boss_rift_overlord'
        ? 12.5
        : 11.5,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.stroke();

    if (!locked) {
      ctx.fillStyle =
        type === 'boss_eternity' ||
        type === 'boss_eternal_horizon' ||
        type === 'boss_rift_overlord'
          ? '#FFFFFF'
          : '#FEF08A';
      ctx.beginPath();
      ctx.arc(0, 0, 4.0 + Math.sin(time * 9) * 1.0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Faceted energy crystal core
    ctx.fillStyle = locked ? '#334155' : hitFlash ? '#FFFFFF' : baseTheme.coreOuter;
    drawPoly(ctx, [
      [0, -13],
      [11, 0],
      [0, 13],
      [-11, 0],
    ]);
    ctx.fill();

    ctx.fillStyle = locked ? '#475569' : baseTheme.coreInner;
    ctx.beginPath();
    ctx.arc(0, 0, 5.2 * (0.9 + pulse * 0.14), 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------------------------------------------------------------------------
// Unified Entry Point — Used 1-to-1 by CombatEngine & EnemyIllustration
// ---------------------------------------------------------------------------

export function drawEnemyModel(ctx: CanvasRenderingContext2D, opts: EnemyRenderOptions) {
  const boss = isBossType(opts.type);
  const { elite = false, locked = false, time, omega = false } = opts;

  ctx.save();
  if (locked) {
    ctx.globalAlpha = 0.55;
  }

  // Omega golden crown halo behind Act II Sectors 29-38 bosses
  if (boss && omega && !locked) {
    drawGlow(ctx, 0, 0, 60, 'rgba(253, 224, 71, 0.34)', 'rgba(245, 158, 11, 0.12)', 0.9);
    ctx.save();
    ctx.rotate(-time * 0.9);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 6]);
    drawRegularPoly(ctx, 8, 50, 0);
    ctx.stroke();
    ctx.restore();
  }

  // Elite golden angular backdrop
  if (elite && !boss && !locked) {
    const auraR =
      opts.type === 'juggernaut' ||
      opts.type === 'carrier' ||
      opts.type === 'brood_queen' ||
      opts.type === 'nexus_guard' ||
      opts.type === 'cosmic_juggernaut'
        ? 23
        : opts.type === 'shieldbearer' ||
            opts.type === 'rammer' ||
            opts.type === 'entropy_sentinel'
          ? 20
          : 17;
    drawEliteBackdrop(ctx, auraR, time);
  }

  if (boss) {
    drawBossModel(ctx, opts);
  } else {
    switch (opts.type) {
      case 'scout':
        drawScout(ctx, opts);
        break;
      case 'shieldbearer':
        drawShieldbearer(ctx, opts);
        break;
      case 'sapper':
        drawSapper(ctx, opts);
        break;
      case 'sniper':
        drawSniper(ctx, opts);
        break;
      case 'phase_jumper':
        drawPhaseJumper(ctx, opts);
        break;
      case 'medic':
        drawMedic(ctx, opts);
        break;
      case 'carrier':
        drawCarrier(ctx, opts);
        break;
      case 'juggernaut':
        drawJuggernaut(ctx, opts);
        break;
      case 'stealth':
        drawStealth(ctx, opts);
        break;
      case 'splitter':
        drawSplitter(ctx, opts);
        break;
      case 'jammer':
        drawJammer(ctx, opts);
        break;
      case 'shield_proj':
        drawShieldProj(ctx, opts);
        break;
      case 'berserker':
        drawBerserker(ctx, opts);
        break;
      case 'mortar':
        drawMortar(ctx, opts);
        break;
      case 'leech':
        drawLeech(ctx, opts);
        break;
      case 'mirror':
        drawMirror(ctx, opts);
        break;
      case 'chrono':
        drawChrono(ctx, opts);
        break;
      case 'incubator':
        drawIncubator(ctx, opts);
        break;
      case 'breaker':
        drawBreaker(ctx, opts);
        break;
      case 'commander':
        drawCommander(ctx, opts);
        break;
      case 'warper':
        drawWarper(ctx, opts);
        break;
      case 'parasite':
        drawParasite(ctx, opts);
        break;
      case 'cryo_drone':
        drawCryoDrone(ctx, opts);
        break;
      case 'siphon':
        drawSiphon(ctx, opts);
        break;
      case 'rammer':
        drawRammer(ctx, opts);
        break;
      case 'reflector':
        drawReflector(ctx, opts);
        break;
      case 'brood_queen':
        drawBroodQueen(ctx, opts);
        break;
      case 'linker':
        drawLinker(ctx, opts);
        break;
      case 'volatile':
        drawVolatile(ctx, opts);
        break;
      case 'nexus_guard':
        drawNexusGuard(ctx, opts);
        break;
      case 'quantum_wraith': {
        const c = opts.locked ? '#475569' : opts.hitFlash ? '#FFFFFF' : '#38BDF8';
        ctx.save();
        ctx.globalAlpha = opts.locked ? 0.65 : 0.85 + Math.sin(opts.time * 9) * 0.14;
        ctx.fillStyle = '#082F49';
        ctx.strokeStyle = c;
        ctx.lineWidth = 1.6;
        drawPoly(ctx, [
          [0, -18],
          [14, -4],
          [8, 16],
          [0, 10],
          [-8, 16],
          [-14, -4],
        ]);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = opts.locked ? '#334155' : '#E0F2FE';
        drawPoly(ctx, [
          [0, -9],
          [5, 0],
          [0, 6],
          [-5, 0],
        ]);
        ctx.fill();
        ctx.restore();
        break;
      }
      case 'void_weaver': {
        const c = opts.locked ? '#475569' : opts.hitFlash ? '#FFFFFF' : '#C084FC';
        ctx.fillStyle = '#2E1065';
        ctx.strokeStyle = c;
        ctx.lineWidth = 1.6;
        drawRegularPoly(ctx, 6, 15, opts.time * 0.8);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = opts.locked ? '#334155' : '#E879F9';
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = opts.locked ? '#475569' : '#FAF5FF';
        ctx.beginPath();
        ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'null_paladin': {
        const c = opts.locked ? '#475569' : opts.hitFlash ? '#FFFFFF' : '#FDE047';
        ctx.fillStyle = '#1E1B4B';
        ctx.strokeStyle = c;
        ctx.lineWidth = 2;
        drawPoly(ctx, [
          [0, -20],
          [17, -10],
          [19, 10],
          [0, 20],
          [-19, 10],
          [-17, -10],
        ]);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = opts.locked ? '#334155' : '#2DD4BF';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 2, 16, Math.PI * 0.12, Math.PI * 0.88);
        ctx.stroke();
        ctx.fillStyle = c;
        drawPoly(ctx, [
          [0, -7],
          [6, 0],
          [0, 7],
          [-6, 0],
        ]);
        ctx.fill();
        break;
      }
      case 'rift_colossus': {
        const c = opts.locked ? '#475569' : opts.hitFlash ? '#FFFFFF' : '#FB7185';
        ctx.fillStyle = '#3B0724';
        ctx.strokeStyle = c;
        ctx.lineWidth = 2.2;
        drawRegularPoly(ctx, 8, 22, Math.PI / 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1E1B4B';
        drawRegularPoly(ctx, 4, 12, opts.time * 0.7);
        ctx.fill();
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'chrono_archon': {
        const c = opts.locked ? '#475569' : opts.hitFlash ? '#FFFFFF' : '#2DD4BF';
        ctx.fillStyle = '#042F2E';
        ctx.strokeStyle = c;
        ctx.lineWidth = 1.6;
        drawPoly(ctx, [
          [0, -19],
          [14, -7],
          [11, 15],
          [0, 19],
          [-11, 15],
          [-14, -7],
        ]);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = opts.locked ? '#334155' : '#FDE047';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(0, 0, 9, opts.time * 2, opts.time * 2 + Math.PI * 1.4);
        ctx.stroke();
        ctx.fillStyle = '#F0FDFA';
        ctx.beginPath();
        ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'astral_lancer': {
        const c = opts.locked ? '#475569' : opts.hitFlash ? '#FFFFFF' : '#38BDF8';
        ctx.fillStyle = makeMetalGrad(ctx, -14, -18, 14, 18, '#0284C7', '#082F49', '#020617', Boolean(opts.hitFlash), Boolean(opts.locked));
        ctx.strokeStyle = c;
        ctx.lineWidth = 1.6;
        // Swept interceptor wings
        drawPoly(ctx, [
          [0, -19],
          [5, -8],
          [17, 2],
          [13, 15],
          [4, 10],
          [0, 18],
          [-4, 10],
          [-13, 15],
          [-17, 2],
          [-5, -8],
        ]);
        ctx.fill();
        ctx.stroke();
        // Twin stern thruster flares
        if (!opts.locked) {
          ctx.fillStyle = '#7DD3FC';
          ctx.fillRect(-8, 11, 3, 5);
          ctx.fillRect(5, 11, 3, 5);
        }
        // Forward lance visor
        ctx.fillStyle = opts.locked ? '#334155' : '#E0F2FE';
        drawPoly(ctx, [
          [0, -13],
          [3.5, -2],
          [0, 4],
          [-3.5, -2],
        ]);
        ctx.fill();
        break;
      }
      case 'singularity_orb': {
        const c = opts.locked ? '#475569' : opts.hitFlash ? '#FFFFFF' : '#A855F7';
        // Outer rotating stabilizer ring
        ctx.save();
        ctx.rotate(opts.time * 1.4);
        ctx.strokeStyle = opts.locked ? '#334155' : '#C084FC';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        // Metallic clamps around orb
        ctx.fillStyle = makeMetalGrad(ctx, -14, -14, 14, 14, '#581C87', '#3B0764', '#090218', Boolean(opts.hitFlash), Boolean(opts.locked));
        ctx.strokeStyle = c;
        ctx.lineWidth = 1.7;
        drawRegularPoly(ctx, 8, 13, Math.PI / 8);
        ctx.fill();
        ctx.stroke();
        // Gravity core
        ctx.fillStyle = opts.locked ? '#1E293B' : '#05020A';
        ctx.beginPath();
        ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = opts.locked ? '#475569' : '#F0ABFC';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        if (!opts.locked) {
          ctx.fillStyle = '#FAF5FF';
          ctx.beginPath();
          ctx.arc(0, 0, 2.5 + Math.sin(opts.time * 8) * 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'entropy_sentinel': {
        const c = opts.locked ? '#475569' : opts.hitFlash ? '#FFFFFF' : '#22D3EE';
        ctx.fillStyle = makeMetalGrad(ctx, -16, -18, 16, 18, '#164E63', '#083344', '#020617', Boolean(opts.hitFlash), Boolean(opts.locked));
        ctx.strokeStyle = c;
        ctx.lineWidth = 1.9;
        // Heavy vanguard armor chassis
        drawPoly(ctx, [
          [-10, -18],
          [10, -18],
          [17, -6],
          [15, 14],
          [0, 19],
          [-15, 14],
          [-17, -6],
        ]);
        ctx.fill();
        ctx.stroke();
        // Shoulder armor plates
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(-16, -9, 6, 14);
        ctx.strokeRect(-16, -9, 6, 14);
        ctx.fillRect(10, -9, 6, 14);
        ctx.strokeRect(10, -9, 6, 14);
        // Reflective forward arc
        const shieldBright = opts.reflectActive || (opts.shieldFlash ?? 0) > 0;
        ctx.strokeStyle = opts.locked ? '#334155' : shieldBright ? '#FDE047' : '#67E8F9';
        ctx.lineWidth = shieldBright ? 3.0 : 2.1;
        ctx.beginPath();
        ctx.arc(0, 4, 17, Math.PI * 0.12, Math.PI * 0.88);
        ctx.stroke();
        // Center crystal
        ctx.fillStyle = c;
        drawPoly(ctx, [
          [0, -7],
          [5.5, 0],
          [0, 7],
          [-5.5, 0],
        ]);
        ctx.fill();
        break;
      }
      case 'abyssal_leecher': {
        const c = opts.locked ? '#475569' : opts.hitFlash ? '#FFFFFF' : '#FB7185';
        // Curved siphon mandibles
        ctx.strokeStyle = c;
        ctx.lineWidth = 2.0;
        for (const dir of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(dir * 7, 5);
          ctx.quadraticCurveTo(dir * 17, 11, dir * 11, 19);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(dir * 8, -4);
          ctx.quadraticCurveTo(dir * 16, -10, dir * 12, -16);
          ctx.stroke();
        }
        // Bio-mech hull
        ctx.fillStyle = makeMetalGrad(ctx, -12, -16, 12, 16, '#881337', '#4C0519', '#090208', Boolean(opts.hitFlash), Boolean(opts.locked));
        ctx.lineWidth = 1.6;
        drawPoly(ctx, [
          [0, -17],
          [11, -5],
          [9, 12],
          [0, 16],
          [-9, 12],
          [-11, -5],
        ]);
        ctx.fill();
        ctx.stroke();
        // Pulsing rose siphon core
        ctx.fillStyle = opts.locked ? '#334155' : '#FFE4E6';
        ctx.beginPath();
        ctx.arc(0, -1, 4.2 + Math.sin(opts.time * 7) * 0.8, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'cosmic_juggernaut': {
        const c = opts.locked ? '#475569' : opts.hitFlash ? '#FFFFFF' : '#FDE047';
        ctx.fillStyle = makeMetalGrad(ctx, -20, -20, 20, 20, '#312E81', '#1E1B4B', '#020617', Boolean(opts.hitFlash), Boolean(opts.locked));
        ctx.strokeStyle = c;
        ctx.lineWidth = 2.2;
        // Heavy siege frame
        drawPoly(ctx, [
          [-14, -20],
          [14, -20],
          [22, -6],
          [19, 14],
          [9, 21],
          [-9, 21],
          [-19, 14],
          [-22, -6],
        ]);
        ctx.fill();
        ctx.stroke();
        // Twin shoulder plasma cannons
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(-19, 6, 6, 15);
        ctx.strokeRect(-19, 6, 6, 15);
        ctx.fillRect(13, 6, 6, 15);
        ctx.strokeRect(13, 6, 6, 15);
        if (!opts.locked) {
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(-17.5, 17, 3, 4);
          ctx.fillRect(14.5, 17, 3, 4);
        }
        // Inner armored shield + golden reactor
        ctx.fillStyle = '#1E293B';
        drawRegularPoly(ctx, 6, 10.5, 0);
        ctx.fill();
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(0, 0, 4.8, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
    }
  }

  // Omega crest crown above boss
  if (boss && omega && !locked) {
    ctx.fillStyle = '#FDE047';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.2;
    drawPoly(ctx, [
      [-11, -40],
      [-7, -51],
      [0, -44],
      [7, -51],
      [11, -40],
    ]);
    ctx.fill();
    ctx.stroke();
  }

  // Elite golden chevron crest above the unit
  if (elite && !boss && !locked) {
    const topY =
      opts.type === 'juggernaut' ||
      opts.type === 'carrier' ||
      opts.type === 'sniper' ||
      opts.type === 'brood_queen' ||
      opts.type === 'cosmic_juggernaut'
        ? -26
        : -23;
    drawEliteChevron(ctx, topY, time);
  }

  ctx.restore();
}
