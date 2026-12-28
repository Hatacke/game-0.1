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
  isPreview?: boolean;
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

  // Dual rear reactive thruster plumes (0 shadowBlur, 60 FPS)
  if (!stealthActive) {
    const flameFlicker = 0.85 + Math.sin(time * 30) * 0.15;
    const flameLen = 13 * flameFlicker;
    for (const tx of [-9, 9]) {
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.moveTo(tx - 3.6, -radius * 0.62);
      ctx.lineTo(tx, -radius * 0.62 - flameLen * 1.45);
      ctx.lineTo(tx + 3.6, -radius * 0.62);
      ctx.closePath();
      ctx.fill();

      ctx.globalAlpha = 0.9;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(tx - 1.6, -radius * 0.62);
      ctx.lineTo(tx, -radius * 0.62 - flameLen * 0.65);
      ctx.lineTo(tx + 1.6, -radius * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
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
  } else if (archetype === 'grav_centurion') {
    // Грави-Центурион: бронеплиты, боковые сопла и 2 контр-вращающихся кольца с грави-сегментами
    const pulse = 0.5 + 0.5 * Math.sin(time * 8);
    // Side grav-thrusters
    for (const sx of [-18, 18]) {
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.3;
      ctx.fillRect(sx - 3.5, -9, 7, 16);
      ctx.strokeRect(sx - 3.5, -9, 7, 16);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.7)';
      ctx.beginPath();
      ctx.moveTo(sx - 2.5, -9);
      ctx.lineTo(sx, -17 - pulse * 4);
      ctx.lineTo(sx + 2.5, -9);
      ctx.closePath();
      ctx.fill();
    }
    // 2 counter-rotating segmented gravity rings
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([8, 5]);
    ctx.beginPath();
    ctx.ellipse(0, 0, 27, 11, time * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.7)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 23, 9, -time * 1.9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    // Layered armored disc hull
    ctx.fillStyle = hitFlash ? '#FFFFFF' : '#082032';
    ctx.strokeStyle = primary;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#123856';
    ctx.beginPath();
    ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
    ctx.fill();
    // Armor plate seams
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.45)';
    ctx.lineWidth = 1.2;
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 + Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 7, Math.sin(a) * 7);
      ctx.lineTo(Math.cos(a) * 16.5, Math.sin(a) * 16.5);
      ctx.stroke();
    }
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(0, 0, 6.5 + pulse * 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.arc(0, 0, 3.0, 0, Math.PI * 2);
    ctx.fill();
  } else if (archetype === 'cryo_phantom') {
    // Крио-Фантом: отсоединённые ледяные крылья, внутренние трещины и кристальные фаски
    const hover = Math.sin(time * 6) * 2.2;
    // Detached crystalline cryo-wings
    ctx.fillStyle = hitFlash ? '#FFFFFF' : '#0E3A4D';
    ctx.strokeStyle = '#67E8F9';
    ctx.lineWidth = 1.7;
    for (const s of [-1, 1] as const) {
      ctx.beginPath();
      ctx.moveTo(s * 14, -14 + hover);
      ctx.lineTo(s * 28, -4 + hover);
      ctx.lineTo(s * 22, 14 + hover);
      ctx.lineTo(s * 13, 6 + hover);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Central faceted diamond hull
    ctx.fillStyle = hitFlash ? '#FFFFFF' : '#092433';
    ctx.strokeStyle = '#A5F3FC';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -25);
    ctx.lineTo(17, -4);
    ctx.lineTo(10, 19);
    ctx.lineTo(0, 26);
    ctx.lineTo(-10, 19);
    ctx.lineTo(-17, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Crystal facets & internal frost cracks
    ctx.strokeStyle = 'rgba(207, 250, 254, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(0, 25);
    ctx.moveTo(-16, -4);
    ctx.lineTo(16, -4);
    ctx.moveTo(-9, 10);
    ctx.lineTo(0, 2);
    ctx.lineTo(9, 10);
    ctx.stroke();
    ctx.fillStyle = '#CFFAFE';
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(6.5, 2);
    ctx.lineTo(0, 13);
    ctx.lineTo(-6.5, 2);
    ctx.closePath();
    ctx.fill();
  } else if (archetype === 'plasma_inquisitor') {
    // Инквизитор Плазмы: наплечные щитки, реакторная решётка и нагрев стволов
    const heat = 0.5 + 0.5 * Math.sin(time * 10);
    // Armored shoulder pauldrons
    ctx.fillStyle = hitFlash ? '#FFFFFF' : '#3B1609';
    ctx.strokeStyle = '#FB923C';
    ctx.lineWidth = 1.8;
    for (const s of [-1, 1] as const) {
      ctx.beginPath();
      ctx.moveTo(s * 14, -18);
      ctx.lineTo(s * 26, -12);
      ctx.lineTo(s * 24, 6);
      ctx.lineTo(s * 15, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Main inquisitor chassis
    ctx.fillStyle = hitFlash ? '#FFFFFF' : '#2B1107';
    ctx.strokeStyle = '#F97316';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-18, -16);
    ctx.lineTo(18, -16);
    ctx.lineTo(15, 16);
    ctx.lineTo(0, 24);
    ctx.lineTo(-15, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Glowing heated twin plasma emitters
    for (const bx of [-13.5, 8.5]) {
      ctx.fillStyle = '#431407';
      ctx.fillRect(bx, 9, 5, 15);
      ctx.fillStyle = heat > 0.5 ? '#FEF08A' : '#FDBA74';
      ctx.fillRect(bx + 1, 16, 3, 8);
    }
    // Reactor grille bars
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(0, -2, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7C2D12';
    ctx.lineWidth = 1.4;
    for (let gy = -6; gy <= 2; gy += 4) {
      ctx.beginPath();
      ctx.moveTo(-6, gy);
      ctx.lineTo(6, gy);
      ctx.stroke();
    }
  } else if (archetype === 'chrono_weaver') {
    // Хроно-Ткач: металлический контур, деления циферблата, 2 стрелки и парящие хроно-призмы
    // Floating outer chrono-prisms
    for (let k = 0; k < 4; k++) {
      const a = time * 1.4 + (k * Math.PI) / 2;
      const px = Math.cos(a) * 24;
      const py = Math.sin(a) * 16;
      ctx.fillStyle = '#E9D5FF';
      ctx.beginPath();
      ctx.moveTo(px, py - 3.5);
      ctx.lineTo(px + 3, py);
      ctx.lineTo(px, py + 3.5);
      ctx.lineTo(px - 3, py);
      ctx.closePath();
      ctx.fill();
    }
    // Metallic hourglass frame
    ctx.fillStyle = hitFlash ? '#FFFFFF' : '#1E0B36';
    ctx.strokeStyle = '#C084FC';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-18, -21);
    ctx.lineTo(18, -21);
    ctx.lineTo(6, 0);
    ctx.lineTo(18, 21);
    ctx.lineTo(-18, 21);
    ctx.lineTo(-6, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Dial ring + 12 tick marks + 2 hands
    ctx.strokeStyle = '#E9D5FF';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
    ctx.stroke();
    for (let t = 0; t < 12; t++) {
      const a = (t * Math.PI * 2) / 12;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 9.5, Math.sin(a) * 9.5);
      ctx.lineTo(Math.cos(a) * 11.5, Math.sin(a) * 11.5);
      ctx.stroke();
    }
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(time * 4.5) * 9, Math.sin(time * 4.5) * 9);
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(time * 0.9) * 6, Math.sin(time * 0.9) * 6);
    ctx.stroke();
  } else if (archetype === 'brood_incubator') {
    // Матка-Инкубатор: щупальца-стабилизаторы, открывающиеся капсулы и пульсация камер дронов
    const pulse = 0.5 + 0.5 * Math.sin(time * 7);
    // Stabilizer bio-tendrils
    ctx.strokeStyle = '#22C55E';
    ctx.lineWidth = 2.0;
    for (const s of [-1, 1] as const) {
      const sway = Math.sin(time * 5 + s) * 4;
      ctx.beginPath();
      ctx.moveTo(s * 16, -12);
      ctx.quadraticCurveTo(s * 26, -18 + sway, s * 22, -26 + sway);
      ctx.stroke();
    }
    // Armored oval chassis
    ctx.fillStyle = hitFlash ? '#FFFFFF' : '#0B2618';
    ctx.strokeStyle = '#4ADE80';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 23, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Front shield crest
    ctx.strokeStyle = '#86EFAC';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 6, 22, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    // 3 pulsing drone incubator pods
    for (const [px, py, r] of [
      [-9, -3, 4.4],
      [9, -3, 4.4],
      [0, 5, 5.0],
    ] as const) {
      ctx.fillStyle = '#14532D';
      ctx.strokeStyle = '#86EFAC';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(px, py, r + 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#BEF264';
      ctx.beginPath();
      ctx.arc(px, py, r * (0.65 + pulse * 0.35), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (archetype === 'obsidian_reaper') {
    // Обсидиановый Жнец: золотая/алая филигрань по кромкам серпов, светящийся шлейф и реактор (читается на тёмном фоне!)
    const pulse = 0.5 + 0.5 * Math.sin(time * 9);
    // Subtle crimson aura silhouette so dark armor never vanishes on space backdrop
    ctx.fillStyle = 'rgba(244, 63, 94, 0.20)';
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
    // Scythe wing-blades with bright gold & crimson filigree edges
    ctx.fillStyle = hitFlash ? '#FFFFFF' : '#1E0D1E';
    ctx.strokeStyle = '#F43F5E';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -25);
    ctx.lineTo(25, 6);
    ctx.lineTo(15, 25);
    ctx.lineTo(6, 12);
    ctx.lineTo(0, 23);
    ctx.lineTo(-6, 12);
    ctx.lineTo(-15, 25);
    ctx.lineTo(-25, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Golden filigree along scythe edges
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -23);
    ctx.lineTo(23, 6);
    ctx.lineTo(15, 22);
    ctx.moveTo(0, -23);
    ctx.lineTo(-23, 6);
    ctx.lineTo(-15, 22);
    ctx.stroke();
    // Glowing chest reactor + crimson visor
    ctx.fillStyle = '#FB7185';
    ctx.fillRect(-9, -7, 18, 4.2);
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(0, 5, 4.6 + pulse * 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 5, 2.1, 0, Math.PI * 2);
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

  // Stealth outline shimmer ring (keep faint HP silhouette visible instead of early return!)
  if (stealthActive) {
    ctx.save();
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.48)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, radius + 3, time * 3, time * 3 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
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

  // Destructible Mini-Boss armor cracks & glowing hull breach (<70% and <38% HP, 0 shadowBlur)
  const mbHpRatio = Math.max(0, Math.min(1, p.hp / Math.max(1, p.maxHp)));
  if (!stealthActive && mbHpRatio < 0.7) {
    ctx.save();
    // Starboard chipped plate + glowing crack
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.moveTo(radius * 0.38, -radius * 0.25);
    ctx.lineTo(radius * 0.74, -radius * 0.05);
    ctx.lineTo(radius * 0.56, radius * 0.24);
    ctx.lineTo(radius * 0.3, radius * 0.06);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#FB923C';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(radius * 0.36, -radius * 0.14);
    ctx.lineTo(radius * 0.08, radius * 0.1);
    ctx.lineTo(radius * 0.28, radius * 0.36);
    ctx.stroke();

    if (mbHpRatio < 0.38) {
      // Port heavy breach + unstable core sparks
      ctx.fillStyle = '#020617';
      ctx.beginPath();
      ctx.moveTo(-radius * 0.4, radius * 0.08);
      ctx.lineTo(-radius * 0.76, radius * 0.28);
      ctx.lineTo(-radius * 0.52, radius * 0.54);
      ctx.lineTo(-radius * 0.28, radius * 0.3);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#F43F5E';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-radius * 0.36, radius * 0.14);
      ctx.lineTo(-radius * 0.05, -radius * 0.08);
      ctx.lineTo(-radius * 0.28, -radius * 0.38);
      ctx.stroke();

      const sp = (time * 3.1) % 1;
      ctx.globalAlpha = 1 - sp;
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(radius * 0.32 + sp * 9, -radius * 0.1 - sp * 11, 2.5, 2.5);
    }
    ctx.restore();
  }

  ctx.restore();

  if (p.isPreview) return;

  // Compact overhead Mini-Boss HP bar + Ability Cast bar + Name/Warning label
  const barW = 66;
  const barY = -radius - 16;
  const hpRatio = Math.max(0, Math.min(1, p.hp / Math.max(1, p.maxHp)));

  ctx.save();
  // Warning / status tag above bar
  if (reflectTelegraph > 0) {
    // Vector warning triangle (no emoji glyph) + 11px readable label
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    const tw = ctx.measureText('ОТРАЖЕНИЕ!').width;
    const triX = -tw / 2 - 8;
    const triY = barY - 15;
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.moveTo(triX, triY - 5);
    ctx.lineTo(triX + 5.5, triY + 4.5);
    ctx.lineTo(triX - 5.5, triY + 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(triX - 0.8, triY - 2.2, 1.6, 3.6);
    ctx.fillRect(triX - 0.8, triY + 2.2, 1.6, 1.4);
    ctx.fillStyle = '#FDE047';
    ctx.fillText('ОТРАЖЕНИЕ!', 5, barY - 11);
  } else if (reflectActive) {
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FB7185';
    ctx.fillText('ОТРАЖЕНИЕ!', 0, barY - 11);
  } else if (invulnActive) {
    ctx.font = '700 10.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FEF08A';
    ctx.fillText('ЭНЕРГОСФЕРА', 0, barY - 11);
  } else if (p.castLabel) {
    ctx.font = '700 10.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#E9D5FF';
    ctx.fillText(p.castLabel, 0, barY - 11);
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

/**
 * DPR-aware interactive Canvas preview renderer for Mini-Bosses in Codex / Archive.
 */
export function renderMiniBossPreviewCanvas(
  canvas: HTMLCanvasElement,
  archetype: MiniBossArchetype,
  accentColor: string,
  size: number,
  options?: { time?: number; hpRatio?: number; locked?: boolean }
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const targetPx = Math.round(size * dpr);
  if (canvas.width !== targetPx || canvas.height !== targetPx) {
    canvas.width = targetPx;
    canvas.height = targetPx;
  }

  const time = options?.time ?? 1.2;
  const hpRatio = options?.hpRatio ?? 1;
  const locked = Boolean(options?.locked);

  ctx.save();
  ctx.scale(targetPx / 84, targetPx / 84);
  ctx.clearRect(0, 0, 84, 84);

  ctx.fillStyle = '#0B1120';
  ctx.beginPath();
  ctx.roundRect(1, 1, 82, 82, 12);
  ctx.fill();

  ctx.strokeStyle = locked ? 'rgba(148,163,184,0.1)' : `${accentColor}44`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(1, 1, 82, 82, 12);
  ctx.stroke();

  ctx.save();
  ctx.translate(42, 43);
  ctx.scale(0.86, 0.86);
  if (locked) ctx.globalAlpha = 0.22;
  drawMiniBossModel(ctx, {
    archetype,
    name: '',
    accentColor: locked ? '#475569' : accentColor,
    time,
    radius: 26,
    hp: Math.round(1000 * hpRatio),
    maxHp: 1000,
    hitFlash: false,
    stealthActive: false,
    invulnActive: false,
    reflectTelegraph: 0,
    reflectActive: false,
    rangedCharge: 0,
    laserLen: 0,
    vulnerable: false,
    castLabel: null,
    castProgress: 0,
    bayOpen: 0.45,
    isPreview: true,
  });
  ctx.restore();
  ctx.restore();
}
