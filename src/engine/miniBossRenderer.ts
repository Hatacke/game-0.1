import { MiniBossArchetype } from '../types/game';

export interface MiniBossRenderParams {
  archetype: MiniBossArchetype;
  name: string;
  accentColor: string;
  time: number;
  radius: number;
  hp: number;
  maxHp: number;
  hitFlash: boolean;
  stealthActive: boolean;
  invulnActive: boolean;
  reflectTelegraph: number; // 0..1 when telegraphing reflect
  reflectActive: boolean;
  rangedCharge: number; // 0..1 when charging ranged burst
  laserLen: number;
  vulnerable: boolean;
  castLabel: string | null;
  castProgress: number; // 0..1
  bayOpen: number; // 0..1 for brood_catapult
}

/**
 * Multi-layered Canvas renderer for the 6 distinct Mini-Boss archetypes,
 * plus commander aura, defensive/offensive ability VFX, and compact HP + cast bars.
 */
export function drawMiniBossModel(
  ctx: CanvasRenderingContext2D,
  p: MiniBossRenderParams
): void {
  const {
    archetype,
    accentColor,
    time,
    radius,
    hitFlash,
    stealthActive,
    invulnActive,
    reflectTelegraph,
    reflectActive,
    rangedCharge,
    laserLen,
    vulnerable,
    bayOpen,
  } = p;

  ctx.save();

  // Full stealth cloak: faint air-distortion shimmer (almost invisible to direct shots)
  if (stealthActive) {
    ctx.globalAlpha = 0.16 + Math.sin(time * 16) * 0.06;
  }

  // Commander purple-gold outer aura
  if (!stealthActive) {
    const auraPulse = 0.32 + Math.sin(time * 5.2) * 0.1;
    ctx.save();
    ctx.strokeStyle = accentColor;
    ctx.globalAlpha = auraPulse;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 6, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#FDE047';
    ctx.globalAlpha = auraPulse * 0.6;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, radius + 9, time * 1.4, time * 1.4 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Ranged burst red lock-on laser telegraph
  if (rangedCharge > 0 && !stealthActive) {
    ctx.save();
    const alpha = 0.28 + rangedCharge * 0.55;
    ctx.strokeStyle = `rgba(244, 63, 94, ${alpha})`;
    ctx.lineWidth = 1.4 + rangedCharge * 1.8;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(0, radius * 0.65);
    ctx.lineTo(0, Math.max(40, laserLen));
    ctx.stroke();
    ctx.setLineDash([]);

    // Red targeting crosshair ring
    const lockR = 14 + (1 - rangedCharge) * 14;
    ctx.strokeStyle = '#FB7185';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, radius * 0.4, lockR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const primary = hitFlash ? '#FFFFFF' : accentColor;

  if (archetype === 'phantom_assassin') {
    // Narrow dark-violet hull, twin plasma blades, glitch aura
    const jitterX = stealthActive ? Math.sin(time * 42) * 2.5 : Math.sin(time * 18) * 0.8;
    ctx.translate(jitterX, 0);

    // Twin sweeping energy blades
    ctx.fillStyle = hitFlash ? '#FFFFFF' : '#C084FC';
    ctx.beginPath();
    ctx.moveTo(-10, -8);
    ctx.lineTo(-27, 4);
    ctx.lineTo(-16, 17);
    ctx.lineTo(-8, 5);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(10, -8);
    ctx.lineTo(27, 4);
    ctx.lineTo(16, 17);
    ctx.lineTo(8, 5);
    ctx.closePath();
    ctx.fill();

    // Sleek dark-violet diamond fuselage
    ctx.fillStyle = hitFlash ? '#FFFFFF' : '#1E1038';
    ctx.strokeStyle = primary;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -25);
    ctx.lineTo(13, -4);
    ctx.lineTo(8, 22);
    ctx.lineTo(0, 15);
    ctx.lineTo(-8, 22);
    ctx.lineTo(-13, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing visor slit + core
    ctx.fillStyle = '#F0ABFC';
    ctx.beginPath();
    ctx.moveTo(-6, 4);
    ctx.lineTo(0, 9);
    ctx.lineTo(6, 4);
    ctx.lineTo(0, 1);
    ctx.closePath();
    ctx.fill();
  } else if (archetype === 'swarm_leech') {
    // Bio-mechanical hull with pulsing crimson energy veins & siphon tentacles
    const pulse = 1 + Math.sin(time * 7) * 0.06;

    // 4 animated siphon tentacles
    ctx.strokeStyle = hitFlash ? '#FFFFFF' : '#FB7185';
    ctx.lineWidth = 2.6;
    for (let i = -1.5; i <= 1.5; i += 1) {
      const sway = Math.sin(time * 6 + i * 1.4) * 5;
      ctx.beginPath();
      ctx.moveTo(i * 8, 10);
      ctx.quadraticCurveTo(i * 14 + sway, 22, i * 10 - sway * 0.6, 29);
      ctx.stroke();
    }

    // Armored bio-carapace
    ctx.fillStyle = hitFlash ? '#FFFFFF' : '#2D0A16';
    ctx.strokeStyle = primary;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, -2, 20 * pulse, 18 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pulsing crimson energy veins
    ctx.strokeStyle = '#FDA4AF';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-12, -10);
    ctx.lineTo(0, 0);
    ctx.lineTo(12, -10);
    ctx.moveTo(-13, 6);
    ctx.lineTo(0, 0);
    ctx.lineTo(13, 6);
    ctx.stroke();

    // Glowing siphon core
    ctx.fillStyle = '#F43F5E';
    ctx.beginPath();
    ctx.arc(0, 0, 6.5 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFE4E6';
    ctx.beginPath();
    ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (archetype === 'mirror_warden') {
    // Crystal-gold hexagon with orbiting reflective prisms
    ctx.fillStyle = hitFlash ? '#FFFFFF' : '#261C06';
    ctx.strokeStyle = primary;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      const px = Math.cos(a) * 21;
      const py = Math.sin(a) * 21;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner crystal facet
    ctx.fillStyle = hitFlash ? '#FFFFFF' : 'rgba(251, 191, 36, 0.35)';
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i + Math.PI / 6;
      const px = Math.cos(a) * 11;
      const py = Math.sin(a) * 11;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    // 3 orbiting reflective prisms
    for (let i = 0; i < 3; i++) {
      const ang = time * 2.4 + (i * Math.PI * 2) / 3;
      const ox = Math.cos(ang) * 27;
      const oy = Math.sin(ang) * 27;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(ang + Math.PI / 2);
      ctx.fillStyle = '#FEF08A';
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(4.5, 0);
      ctx.lineTo(0, 6);
      ctx.lineTo(-4.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  } else if (archetype === 'tech_saboteur') {
    // Asymmetric hacker drone with antennae & yellow-red interference sparks
    // Signal antennae
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, -12);
    ctx.lineTo(-20, -25);
    ctx.moveTo(8, -14);
    ctx.lineTo(17, -26);
    ctx.stroke();

    // Blinking beacon tips
    ctx.fillStyle = Math.sin(time * 14) > 0 ? '#EF4444' : '#FDE047';
    ctx.beginPath();
    ctx.arc(-20, -25, 3, 0, Math.PI * 2);
    ctx.arc(17, -26, 3, 0, Math.PI * 2);
    ctx.fill();

    // Asymmetric armored hull
    ctx.fillStyle = hitFlash ? '#FFFFFF' : '#261409';
    ctx.strokeStyle = primary;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-18, -10);
    ctx.lineTo(4, -18);
    ctx.lineTo(22, -6);
    ctx.lineTo(16, 15);
    ctx.lineTo(-4, 21);
    ctx.lineTo(-21, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hacker glitch eye + sparks
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(-9, -4, 18, 6);
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(-4 + Math.sin(time * 12) * 3, -3, 7, 4);
  } else if (archetype === 'brood_catapult') {
    // Wide siege hull with opening side launch bays
    const baySpread = 4 + bayOpen * 7;

    // Left & right launch bays
    ctx.fillStyle = hitFlash ? '#FFFFFF' : '#0A291E';
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 2;
    ctx.fillRect(-26 - baySpread * 0.4, -10, 11, 20);
    ctx.strokeRect(-26 - baySpread * 0.4, -10, 11, 20);
    ctx.fillRect(15 + baySpread * 0.4, -10, 11, 20);
    ctx.strokeRect(15 + baySpread * 0.4, -10, 11, 20);

    // Bay interior glow
    ctx.fillStyle = bayOpen > 0.2 ? '#FDE047' : '#10B981';
    ctx.fillRect(-23 - baySpread * 0.4, -6, 5, 12);
    ctx.fillRect(18 + baySpread * 0.4, -6, 5, 12);

    // Main central siege hull
    ctx.fillStyle = hitFlash ? '#FFFFFF' : '#0E241C';
    ctx.strokeStyle = primary;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-15, -20);
    ctx.lineTo(15, -20);
    ctx.lineTo(20, 6);
    ctx.lineTo(12, 20);
    ctx.lineTo(-12, 20);
    ctx.lineTo(-20, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Central brood core
    ctx.fillStyle = '#6EE7B7';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // assault_sniper: Armored exo-unit with long rail barrel & side thrusters
    // Side thruster flames
    const flame = 6 + Math.sin(time * 24) * 3;
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.moveTo(-18, -14);
    ctx.lineTo(-14, -14 - flame);
    ctx.lineTo(-10, -14);
    ctx.moveTo(10, -14);
    ctx.lineTo(14, -14 - flame);
    ctx.lineTo(18, -14);
    ctx.fill();

    // Armored shoulders & torso
    ctx.fillStyle = hitFlash ? '#FFFFFF' : '#0B1D33';
    ctx.strokeStyle = primary;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-21, -12);
    ctx.lineTo(21, -12);
    ctx.lineTo(16, 12);
    ctx.lineTo(0, 18);
    ctx.lineTo(-16, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Long dual-rail sniper barrel pointing down toward Bastion
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#7DD3FC';
    ctx.lineWidth = 1.6;
    ctx.fillRect(-4.5, 4, 9, 25);
    ctx.strokeRect(-4.5, 4, 9, 25);

    // Charged barrel tip
    ctx.fillStyle = rangedCharge > 0 ? '#FB7185' : '#38BDF8';
    ctx.beginPath();
    ctx.arc(0, 29, 3.2 + rangedCharge * 2, 0, Math.PI * 2);
    ctx.fill();

    // Sniper optical visor
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(-8, -5, 16, 4);
  }

  // Stealth outline shimmer ring
  if (stealthActive) {
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, radius + 2, time * 3, time * 3 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    return;
  }

  // Invulnerability gold-white energy dome
  if (invulnActive) {
    ctx.save();
    const grad = ctx.createRadialGradient(0, 0, radius * 0.25, 0, 0, radius + 12);
    grad.addColorStop(0, 'rgba(254, 249, 195, 0.12)');
    grad.addColorStop(0.7, 'rgba(250, 204, 21, 0.28)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.85)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Reflect telegraph (1.0s warning) or Active Mirror-Crimson Reflect Ring (2.2s)
  if (reflectTelegraph > 0 || reflectActive) {
    ctx.save();
    const ringR = radius + (reflectActive ? 11 : 14 - reflectTelegraph * 3);
    ctx.strokeStyle = reflectActive ? '#F43F5E' : '#FBBF24';
    ctx.lineWidth = reflectActive ? 3.2 : 2.2;
    if (!reflectActive) ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    if (reflectActive) {
      // Rotating mirror shards around reflect shield
      for (let i = 0; i < 6; i++) {
        const a = time * 4.5 + (i * Math.PI) / 3;
        const sx = Math.cos(a) * (ringR + 2);
        const sy = Math.sin(a) * (ringR + 2);
        ctx.fillStyle = '#FFE4E6';
        ctx.beginPath();
        ctx.arc(sx, sy, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Post-invuln vulnerability indicator (+20% damage)
  if (vulnerable) {
    ctx.save();
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, radius + 8, -time * 3, -time * 3 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  ctx.restore();

  // Compact overhead Mini-Boss HP bar + Ability Cast bar + Name/Warning label
  const barW = 66;
  const barY = -radius - 16;
  const hpRatio = Math.max(0, Math.min(1, p.hp / Math.max(1, p.maxHp)));

  ctx.save();
  // Warning / status tag above bar
  if (reflectTelegraph > 0) {
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FDE047';
    ctx.fillText('⚠ ОТРАЖЕНИЕ!', 0, barY - 12);
  } else if (reflectActive) {
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FB7185';
    ctx.fillText('ОТРАЖЕНИЕ!', 0, barY - 12);
  } else if (invulnActive) {
    ctx.font = '700 9.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FEF08A';
    ctx.fillText('ЭНЕРГОСФЕРА', 0, barY - 12);
  } else if (p.castLabel) {
    ctx.font = '700 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#E9D5FF';
    ctx.fillText(p.castLabel, 0, barY - 12);
  }

  // Ability cast progress bar (directly above HP bar)
  if (p.castProgress > 0) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(-barW / 2, barY - 7, barW, 4);
    ctx.fillStyle = reflectTelegraph > 0 || reflectActive ? '#FB7185' : '#C084FC';
    ctx.fillRect(-barW / 2, barY - 7, barW * Math.min(1, p.castProgress), 4);
  }

  // HP bar background + border
  ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
  ctx.fillRect(-barW / 2 - 1, barY - 1, barW + 2, 7.5);
  ctx.fillStyle = accentColor;
  ctx.fillRect(-barW / 2, barY, barW * hpRatio, 5.5);
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.75)';
  ctx.lineWidth = 1;
  ctx.strokeRect(-barW / 2 - 1, barY - 1, barW + 2, 7.5);
  ctx.restore();
}
