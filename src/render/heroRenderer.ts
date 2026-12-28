import { HeroSkinDef, WeaponId } from '../types/game';

export interface GuardianHeroRenderOptions {
  skin: HeroSkinDef;
  weaponId: WeaponId;
  x: number;
  y: number;
  scale?: number;
  time: number;
  recoil?: number;
  muzzleFlash?: number;
  muzzleColor?: string;
  barrelHeat?: number; // 0..1 smooth thermal glow on sustained fire
  barrelSpin?: number; // radians for rotary gatling barrels
  tiltRad?: number;
  thrusterPower?: number; // 0..1 when dashing/switching lanes
  overdrive?: boolean;
  stasis?: boolean;
  interceptPrimed?: boolean;
  voidRampStacks?: number;
  showShadow?: boolean;
}

type MuzzleFlashStyle =
  | 'cone'
  | 'rail'
  | 'gravity'
  | 'cryo'
  | 'arc'
  | 'acid'
  | 'disc'
  | 'beam';

function drawRoundedRect(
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

function drawBarrelHeatOverlay(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  heat: number
) {
  if (heat <= 0.08) return;
  const intensity = Math.min(1, (heat - 0.08) / 0.92);
  ctx.save();
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, `rgba(254, 215, 170, ${(intensity * 0.85).toFixed(2)})`);
  grad.addColorStop(0.45, `rgba(249, 115, 22, ${(intensity * 0.72).toFixed(2)})`);
  grad.addColorStop(1, `rgba(220, 38, 38, ${(intensity * 0.15).toFixed(2)})`);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

function drawWeaponMuzzleFlash(
  ctx: CanvasRenderingContext2D,
  muzzleY: number,
  flash: number,
  color: string,
  style: MuzzleFlashStyle,
  time: number
) {
  if (flash <= 0.02) return;
  const alpha = Math.min(1, flash * 1.15);
  const f = Math.min(1, flash);

  ctx.save();
  ctx.translate(0, muzzleY);
  ctx.globalAlpha = alpha;

  switch (style) {
    case 'cone': {
      // Направленный конус вспышки + яркое ядро (без покадрового createLinearGradient)
      const len = 8 + f * 12;
      const spread = 3.5 + f * 5.2;
      ctx.fillStyle = color;
      ctx.globalAlpha = alpha * 0.45;
      ctx.beginPath();
      ctx.moveTo(0, 1);
      ctx.lineTo(-spread, -len * 0.78);
      ctx.lineTo(0, -len);
      ctx.lineTo(spread, -len * 0.78);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FDE047';
      ctx.globalAlpha = alpha * 0.85;
      ctx.beginPath();
      ctx.moveTo(0, 1);
      ctx.lineTo(-spread * 0.62, -len * 0.56);
      ctx.lineTo(0, -len * 0.72);
      ctx.lineTo(spread * 0.62, -len * 0.56);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(0, -2, 2.2 + f * 1.4, 0, Math.PI * 2);
      ctx.fill();

      // Side muzzle brake gas jets
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.moveTo(-2, 0);
      ctx.lineTo(-spread * 1.15, -2.5);
      ctx.lineTo(-2, -3.5);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(2, 0);
      ctx.lineTo(spread * 1.15, -2.5);
      ctx.lineTo(2, -3.5);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'rail': {
      // Hyper-bright blue/cyan electric rail spark + twin perpendicular Mach shock arcs
      const sparkLen = 10 + f * 13;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, 1);
      ctx.lineTo(0, -sparkLen);
      ctx.stroke();

      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, -3.5, 5.5 + (1 - f) * 4, 1.8, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, -1, 2.8 + f * 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Diagonal rail sparks
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.1;
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(dir * 1.5, -1);
        ctx.lineTo(dir * (5 + f * 4), -4 - f * 4);
        ctx.stroke();
      }
      break;
    }

    case 'gravity': {
      // Expanding violet gravitational shock ring + dark-bright singularity core
      const r = 4.5 + (1 - f) * 7.5;
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.arc(0, -2, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, -2, r * 1.35, r * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#FAF5FF';
      ctx.beginPath();
      ctx.arc(0, -2, 2.5 + f * 2.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'cryo': {
      // Морозное облако + кристаллы (без покадрового createRadialGradient)
      const cloudR = 5.5 + (1 - f) * 5.5;
      ctx.fillStyle = '#38BDF8';
      ctx.globalAlpha = alpha * 0.25;
      ctx.beginPath();
      ctx.arc(0, -4, cloudR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7DD3FC';
      ctx.globalAlpha = alpha * 0.55;
      ctx.beginPath();
      ctx.arc(0, -4, cloudR * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F0F9FF';
      ctx.globalAlpha = alpha * 0.9;
      ctx.beginPath();
      ctx.arc(0, -4, cloudR * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha;

      ctx.fillStyle = '#E0F2FE';
      for (const [cx, cy, s] of [
        [-4.2, -5.5, 2.1],
        [4.1, -6.2, 2.0],
        [0, -9.5, 2.4],
      ]) {
        ctx.beginPath();
        ctx.moveTo(cx, cy - s);
        ctx.lineTo(cx + s * 0.65, cy);
        ctx.lineTo(cx, cy + s);
        ctx.lineTo(cx - s * 0.65, cy);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case 'arc': {
      // Forked lightning crown bursting from electrodes
      const jitter = Math.sin(time * 60) * 1.8;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-3.5, 1);
      ctx.lineTo(-5 + jitter, -5);
      ctx.lineTo(0, -10 - f * 5);
      ctx.lineTo(5 - jitter, -5);
      ctx.lineTo(3.5, 1);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(jitter, -5);
      ctx.lineTo(-jitter * 0.7, -11 - f * 4);
      ctx.stroke();
      break;
    }

    case 'acid': {
      // Биокислотное распыление (без покадрового createRadialGradient)
      const r = 5 + f * 5.5;
      ctx.fillStyle = '#84CC16';
      ctx.globalAlpha = alpha * 0.28;
      ctx.beginPath();
      ctx.arc(0, -4, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#A3E635';
      ctx.globalAlpha = alpha * 0.6;
      ctx.beginPath();
      ctx.arc(0, -4, r * 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ECFCCB';
      ctx.globalAlpha = alpha * 0.92;
      ctx.beginPath();
      ctx.arc(0, -4, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#BEF264';
      ctx.beginPath();
      ctx.arc(-4, -8, 1.4, 0, Math.PI * 2);
      ctx.arc(4.2, -7.2, 1.3, 0, Math.PI * 2);
      ctx.arc(0.5, -10.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'disc': {
      // Horizontal cyan energy-slit flare
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(0, -1, 7.5 + f * 5, 2.2 + f * 1.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ECFEFF';
      ctx.beginPath();
      ctx.ellipse(0, -1, 4.5 + f * 2.5, 1.1, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'beam': {
      // Sharp focused 4-point star flare
      const len = 8 + f * 9;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -len);
      ctx.lineTo(2.4, -2.5);
      ctx.lineTo(len * 0.6, 0);
      ctx.lineTo(2.4, 2);
      ctx.lineTo(0, 4);
      ctx.lineTo(-2.4, 2);
      ctx.lineTo(-len * 0.6, 0);
      ctx.lineTo(-2.4, -2.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, -1, 2.4 + f * 1.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

function drawEquippedGuardianWeapon(
  ctx: CanvasRenderingContext2D,
  weaponId: WeaponId,
  time: number,
  recoilOffset: number,
  muzzleFlash: number,
  muzzleColor: string,
  barrelHeat: number,
  barrelSpin: number,
  voidRampStacks: number,
  accent: string
) {
  ctx.save();
  // Weapon held along right side / center-forward (-Y is forward); recoil pushes barrel back along +Y
  ctx.translate(6.6, recoilOffset);

  let muzzleY = -26;
  let flashColor = muzzleColor || accent;
  let flashStyle: MuzzleFlashStyle = 'cone';

  switch (weaponId) {
    case 'pulse_rifle': {
      // Top-down tactical sci-fi assault rifle: stock butt, receiver, collimator rail, perforated shroud, muzzle brake
      // Stock & receiver
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 0.95;
      drawRoundedRect(ctx, -2.4, -4, 4.8, 8.5, 1.2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, -2.8, -19, 5.6, 16, 1.2);
      ctx.fill();
      ctx.stroke();

      // Side-mounted angled magazine peeking slightly on left & collimator on top
      ctx.fillStyle = '#0B1120';
      ctx.fillRect(-3.8, -13, 1.3, 4.5);
      ctx.fillStyle = '#334155';
      ctx.fillRect(-1.5, -14.5, 3, 5.5);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(-0.8, -13.2, 1.6, 3);

      // Perforated handguard & cooling rails
      ctx.fillStyle = '#334155';
      ctx.fillRect(-2.1, -24.5, 4.2, 6);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(-1.6, -24, 0.9, 5);
      ctx.fillRect(0.7, -24, 0.9, 5);

      // Outer barrel + muzzle brake
      ctx.fillStyle = '#475569';
      ctx.fillRect(-1.2, -28.5, 2.4, 4.5);
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 0.75;
      ctx.fillRect(-1.9, -30.5, 3.8, 2.5);
      ctx.strokeRect(-1.9, -30.5, 3.8, 2.5);
      drawBarrelHeatOverlay(ctx, -1.6, -30.2, 3.2, 7.5, barrelHeat * 0.75);

      muzzleY = -31.5;
      flashColor = '#38BDF8';
      flashStyle = 'rail';
      break;
    }

    case 'plasma_scatter': {
      // Heavy wide double-barrel plasma shotgun with ribbed pump & glowing orange side cell
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 0.95;
      drawRoundedRect(ctx, -2.8, -3, 5.6, 7, 1.2);
      ctx.fill();
      ctx.stroke();

      // Chunky steel receiver
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, -4.1, -18, 8.2, 16, 1.5);
      ctx.fill();
      ctx.stroke();

      // Glowing orange plasma core block on right side
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(3.2, -15, 2.2, 8.5);
      ctx.fillStyle = '#FB923C';
      ctx.fillRect(3.6, -14.2, 1.4, 7);

      // Ribbed pump forend
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 0.85;
      drawRoundedRect(ctx, -4.3, -24, 8.6, 6.5, 1.1);
      ctx.fill();
      ctx.stroke();

      // Wide side-by-side twin barrels + orange muzzle glow
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 0.8;
      ctx.fillRect(-3.3, -27.5, 2.7, 9);
      ctx.strokeRect(-3.3, -27.5, 2.7, 9);
      ctx.fillRect(0.6, -27.5, 2.7, 9);
      ctx.strokeRect(0.6, -27.5, 2.7, 9);

      ctx.fillStyle = '#FED7AA';
      ctx.fillRect(-2.7, -28.2, 1.5, 1.4);
      ctx.fillRect(1.2, -28.2, 1.5, 1.4);
      drawBarrelHeatOverlay(ctx, -3.3, -27.5, 6.6, 8, barrelHeat);

      muzzleY = -28.5;
      flashColor = '#FB923C';
      flashStyle = 'cone';
      break;
    }

    case 'rail_lance': {
      // Very long twin parallel steel rails with visible central gap, 4 glowing blue coils & scope
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 0.9;
      drawRoundedRect(ctx, -2.6, -2, 5.2, 7, 1.1);
      ctx.fill();
      ctx.stroke();

      // Heavy breech receiver + optical scope
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, -3.2, -16, 6.4, 15, 1.2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#090D16';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 0.8;
      drawRoundedRect(ctx, -1.6, -14.5, 3.2, 8.5, 1);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-0.9, -15, 1.8, 1.4);

      // Two long parallel metallic rails with gap between them
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 0.75;
      ctx.fillRect(-2.8, -37, 1.8, 22);
      ctx.strokeRect(-2.8, -37, 1.8, 22);
      ctx.fillRect(1.0, -37, 1.8, 22);
      ctx.strokeRect(1.0, -37, 1.8, 22);

      // Central energized rail gap
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-0.55, -36, 1.1, 20);

      // 4 glowing blue electromagnetic accelerator coils bridging the rails
      for (const cy of [-33, -28.5, -24, -19.5]) {
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(-3.4, cy, 6.8, 2.2);
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(-2.9, cy + 0.5, 5.8, 1.2);
      }
      drawBarrelHeatOverlay(ctx, -2.8, -37, 5.6, 12, barrelHeat * 0.85);

      muzzleY = -38;
      flashColor = '#38BDF8';
      flashStyle = 'rail';
      break;
    }

    case 'arc_projector': {
      // Heavy transformer receiver + twin copper/steel Tesla prongs with crackling arc sphere
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, -3.3, -17, 6.6, 17, 1.5);
      ctx.fill();
      ctx.stroke();

      // Transformer coil fins
      ctx.fillStyle = '#A78BFA';
      for (const ry of [-14, -11, -8]) {
        ctx.fillRect(-3.9, ry, 7.8, 1.3);
      }

      // Twin splayed steel electrodes
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-2.4, -16);
      ctx.lineTo(-4.8, -28);
      ctx.moveTo(2.4, -16);
      ctx.lineTo(4.8, -28);
      ctx.stroke();

      // Central rod + live electric core
      ctx.fillStyle = '#A78BFA';
      ctx.fillRect(-0.9, -24, 1.8, 8);
      const sparkR = 2.1 + Math.sin(time * 26) * 0.55;
      ctx.fillStyle = '#EDE9FE';
      ctx.beginPath();
      ctx.arc(0, -25.5, sparkR, 0, Math.PI * 2);
      ctx.fill();

      muzzleY = -28.5;
      flashColor = '#A78BFA';
      flashStyle = 'arc';
      break;
    }

    case 'void_resonator': {
      // Aggressive dark crimson steel chassis + red energy conduit + crystal emitter tip
      ctx.fillStyle = '#18181B';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, -3, -18, 6, 18, 1.4);
      ctx.fill();
      ctx.stroke();

      // Glowing crimson energy tube along top of receiver
      ctx.fillStyle = '#4C0519';
      ctx.fillRect(-1.2, -16, 2.4, 12);
      ctx.fillStyle = '#F43F5E';
      ctx.fillRect(-0.7, -15.5, 1.4, 11);

      // Twin angular blade shrouds cradling the crimson emitter crystal
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(-2.8, -17);
      ctx.lineTo(-3.4, -27);
      ctx.lineTo(-1.5, -24);
      ctx.lineTo(-1.5, -17);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(2.8, -17);
      ctx.lineTo(3.4, -27);
      ctx.lineTo(1.5, -24);
      ctx.lineTo(1.5, -17);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      const glow = 0.55 + Math.min(1, voidRampStacks / 6) * 0.45;
      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.moveTo(0, -32.5);
      ctx.lineTo(2.6, -23);
      ctx.lineTo(0, -18);
      ctx.lineTo(-2.6, -23);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 228, 230, ${glow.toFixed(2)})`;
      ctx.lineWidth = 1;
      ctx.stroke();

      muzzleY = -33.5;
      flashColor = '#F43F5E';
      flashStyle = 'beam';
      break;
    }

    case 'twin_gatling': {
      // Massive rotary minigun with carry handle, side ammo drum & 5 visually spinning barrels with clamps
      // Side ammo drum box
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 0.9;
      drawRoundedRect(ctx, -6.4, -12, 4.2, 8.5, 1.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(-5.2, -9.5, 1.8, 3.5);

      // Heavy drive housing + top carry handle bar
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.05;
      drawRoundedRect(ctx, -4.3, -17, 8.6, 17, 1.6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#475569';
      ctx.fillRect(-1.3, -15, 2.6, 11);

      // 5 rotating long barrels animated via barrelSpin
      const spinAngle = barrelSpin || time * 6;
      const barrels: Array<{ bx: number; depth: number }> = [];
      for (let i = 0; i < 5; i++) {
        const a = spinAngle + (i * Math.PI * 2) / 5;
        barrels.push({ bx: Math.cos(a) * 3.1, depth: Math.sin(a) });
      }
      barrels.sort((a, b) => a.depth - b.depth);
      for (const b of barrels) {
        const shade = b.depth > 0 ? '#CBD5E1' : '#64748B';
        ctx.fillStyle = shade;
        ctx.fillRect(b.bx - 0.75, -31.5, 1.5, 15);
      }

      // Thermal red-hot glow on rotary barrels under sustained fire
      drawBarrelHeatOverlay(ctx, -3.7, -31.5, 7.4, 13.5, barrelHeat);

      // Barrel clamp rings
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 0.75;
      for (const cy of [-29.5, -24.5, -19.5]) {
        ctx.fillRect(-4.1, cy, 8.2, 2.2);
        ctx.strokeRect(-4.1, cy, 8.2, 2.2);
      }
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(-3.6, -29, 7.2, 1);

      muzzleY = -32.5;
      flashColor = '#FBBF24';
      flashStyle = 'cone';
      break;
    }

    case 'cryo_blizzard': {
      // Rounded cryo chassis with twin pressurized liquid nitrogen canisters on sides + wide frost nozzle
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, -3.2, -18, 6.4, 17, 2.2);
      ctx.fill();
      ctx.stroke();

      // Twin transparent liquid nitrogen canisters flanking the body
      for (const cx of [-5.2, 2.6]) {
        ctx.fillStyle = '#082F49';
        ctx.strokeStyle = '#BAE6FD';
        ctx.lineWidth = 0.85;
        drawRoundedRect(ctx, cx, -16, 2.6, 11.5, 1.2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(cx + 0.5, -14.2, 1.6, 8);
      }

      // Cooling tubes into wide flared frost nozzle
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#7DD3FC';
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(-2.6, -18);
      ctx.lineTo(-4.8, -27);
      ctx.lineTo(4.8, -27);
      ctx.lineTo(2.6, -18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#BAE6FD';
      ctx.fillRect(-3.6, -27.5, 7.2, 1.8);

      muzzleY = -28.5;
      flashColor = '#7DD3FC';
      flashStyle = 'cryo';
      break;
    }

    case 'ricochet_disc': {
      // Wide flat horizontal slit rail launcher with glowing turquoise spinning energy disc protruding 1/3
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, -3.6, -16, 7.2, 16, 1.5);
      ctx.fill();
      ctx.stroke();

      // Spinning turquoise energy disc nested in the front slit
      ctx.save();
      ctx.translate(0, -25.5);
      ctx.rotate(time * 10);
      ctx.fillStyle = '#065F46';
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#A7F3D0';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-3.6, 0);
      ctx.lineTo(3.6, 0);
      ctx.moveTo(0, -3.6);
      ctx.lineTo(0, 3.6);
      ctx.stroke();
      ctx.restore();

      // Left & right magnetic launch rails framing the disc
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 0.85;
      ctx.fillRect(-4.6, -25.5, 2.2, 11.5);
      ctx.strokeRect(-4.6, -25.5, 2.2, 11.5);
      ctx.fillRect(2.4, -25.5, 2.2, 11.5);
      ctx.strokeRect(2.4, -25.5, 2.2, 11.5);

      muzzleY = -29;
      flashColor = '#34D399';
      flashStyle = 'disc';
      break;
    }

    case 'acid_launcher': {
      // Pressurized green bio-acid side tank + thick mortar launch tube
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, -3.6, -17, 7.2, 16, 1.6);
      ctx.fill();
      ctx.stroke();

      // Pressurized bio-acid canister mounted alongside
      ctx.fillStyle = '#14532D';
      ctx.strokeStyle = '#84CC16';
      ctx.lineWidth = 0.9;
      drawRoundedRect(ctx, 2.8, -16, 3.1, 11, 1.4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#A3E635';
      ctx.fillRect(3.5, -14, 1.7, 7);

      // Wide thick mortar barrel with lime clamp bands
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 0.9;
      drawRoundedRect(ctx, -3.2, -27.5, 6.4, 11.5, 1.1);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#84CC16';
      ctx.fillRect(-3.4, -26.5, 6.8, 2);
      ctx.fillRect(-3.4, -21.5, 6.8, 1.6);

      muzzleY = -28.5;
      flashColor = '#84CC16';
      flashStyle = 'acid';
      break;
    }

    case 'wasp_missiles': {
      // Bulky boxy multi-cell micro-missile launcher pod with amber warhead tips
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, -4.6, -24, 9.2, 22, 1.6);
      ctx.fill();
      ctx.stroke();

      // Targeting radar pod on top
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 0.85;
      drawRoundedRect(ctx, -2.5, -13, 5, 7, 1);
      ctx.fill();
      ctx.stroke();

      // 3 visible micro-missile warheads peeking out the front launch tubes
      for (const mx of [-2.8, 0, 2.8]) {
        ctx.fillStyle = '#090D16';
        ctx.fillRect(mx - 1, -24.5, 2, 4);
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.moveTo(mx, -27);
        ctx.lineTo(mx + 1.1, -24);
        ctx.lineTo(mx - 1.1, -24);
        ctx.closePath();
        ctx.fill();
      }
      drawBarrelHeatOverlay(ctx, -4.4, -24, 8.8, 5, barrelHeat * 0.7);

      muzzleY = -27.5;
      flashColor = '#F59E0B';
      flashStyle = 'cone';
      break;
    }

    case 'prism_laser': {
      // Sleek receiver with amethyst prism chamber + twin focusing rings + subtle laser sight
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, -2.9, -18, 5.8, 17, 1.3);
      ctx.fill();
      ctx.stroke();

      // Faceted prism crystal on top
      ctx.fillStyle = '#E879F9';
      ctx.strokeStyle = '#FAE8FF';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, -16.5);
      ctx.lineTo(2.4, -12);
      ctx.lineTo(0, -8);
      ctx.lineTo(-2.4, -12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Laser emitter barrel + twin lens rings
      ctx.fillStyle = '#334155';
      ctx.fillRect(-1.8, -30, 3.6, 12.5);
      ctx.fillStyle = '#F5D0FE';
      ctx.fillRect(-0.6, -30.5, 1.2, 13);
      ctx.fillStyle = '#4A044E';
      ctx.strokeStyle = '#E879F9';
      ctx.lineWidth = 0.85;
      ctx.fillRect(-2.7, -27.5, 5.4, 2);
      ctx.strokeRect(-2.7, -27.5, 5.4, 2);
      ctx.fillRect(-2.7, -22.5, 5.4, 2);
      ctx.strokeRect(-2.7, -22.5, 5.4, 2);

      // Subtle laser target line
      ctx.strokeStyle = 'rgba(232, 121, 249, 0.35)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(0, -31);
      ctx.lineTo(0, -52);
      ctx.stroke();

      muzzleY = -31.5;
      flashColor = '#E879F9';
      flashStyle = 'beam';
      break;
    }

    case 'grav_mortar': {
      // Heavy short wide-bore mortar with central rotary drum + violet/orange gravity rings at muzzle
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, -3.4, -11, 6.8, 12, 1.4);
      ctx.fill();
      ctx.stroke();

      // Bulging central revolver drum cylinder
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, -5, -18.5, 10, 8.5, 2.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FB923C';
      ctx.fillRect(-4.2, -15, 8.4, 1.8);

      // Very thick short large-caliber barrel
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, -3.9, -26.5, 7.8, 9, 1.3);
      ctx.fill();
      ctx.stroke();
      drawBarrelHeatOverlay(ctx, -3.6, -26.5, 7.2, 8, barrelHeat);

      // Twin purple/orange gravity rings floating around muzzle
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, -28, 5, 1.6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#FB923C';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(0, -30, 3.8, 1.2, 0, 0, Math.PI * 2);
      ctx.stroke();

      muzzleY = -30.5;
      flashColor = '#FB923C';
      flashStyle = 'gravity';
      break;
    }

    case 'shadow_sniper': {
      // Ultra-long suppressed matte-black sniper rifle with skeletal stock, long optic, bipod nubs & laser sight
      ctx.fillStyle = '#09090B';
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 0.9;
      drawRoundedRect(ctx, -2.3, -17, 4.6, 20, 1.1);
      ctx.fill();
      ctx.stroke();

      // Long sniper scope with red lens glint
      ctx.fillStyle = '#18181B';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 0.8;
      drawRoundedRect(ctx, -1.5, -16, 3, 10, 0.9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F43F5E';
      ctx.fillRect(-1, -16.5, 2, 1.2);

      // Folded bipod legs flanking handguard
      ctx.fillStyle = '#475569';
      ctx.fillRect(-3.4, -24, 1.1, 6.5);
      ctx.fillRect(2.3, -24, 1.1, 6.5);

      // Extended precision barrel + matte cylindrical suppressor
      ctx.fillStyle = '#475569';
      ctx.fillRect(-1.1, -30, 2.2, 13);
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 0.9;
      drawRoundedRect(ctx, -1.9, -40, 3.8, 11.5, 1);
      ctx.fill();
      ctx.stroke();

      // Crimson laser designator beam
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.5)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, -40.5);
      ctx.lineTo(0, -60);
      ctx.stroke();

      muzzleY = -41;
      flashColor = '#C084FC';
      flashStyle = 'gravity';
      break;
    }

    case 'nova_rifle': {
      // Solar golden carbine with twin lateral heat-sink cooling fins & heavy compensator
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, -3.1, -19, 6.2, 19, 1.4);
      ctx.fill();
      ctx.stroke();

      // Solar radiator fins along handguard
      ctx.fillStyle = '#FDE047';
      for (const ry of [-25, -22.5, -20]) {
        ctx.fillRect(-4.1, ry, 8.2, 1.3);
      }

      // Barrel & star compensator
      ctx.fillStyle = '#475569';
      ctx.fillRect(-1.6, -29, 3.2, 10.5);
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 0.85;
      ctx.fillRect(-2.4, -31.5, 4.8, 3);
      ctx.strokeRect(-2.4, -31.5, 4.8, 3);
      drawBarrelHeatOverlay(ctx, -2.2, -31, 4.4, 10, barrelHeat);

      muzzleY = -32.5;
      flashColor = '#FDE047';
      flashStyle = 'cone';
      break;
    }

    case 'quantum_splitter': {
      // Split-fork cyan & magenta barrels framing a glowing teal quantum core
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#2DD4BF';
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, -3, -17, 6, 17, 1.4);
      ctx.fill();
      ctx.stroke();

      // Split prongs
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#2DD4BF';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-2.6, -16);
      ctx.lineTo(-4.8, -28.5);
      ctx.lineTo(-2.6, -28.5);
      ctx.lineTo(-1, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#E879F9';
      ctx.beginPath();
      ctx.moveTo(2.6, -16);
      ctx.lineTo(4.8, -28.5);
      ctx.lineTo(2.6, -28.5);
      ctx.lineTo(1, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Central levitating quantum core
      ctx.fillStyle = '#CCFBF1';
      ctx.beginPath();
      ctx.arc(0, -22, 2.3 + Math.sin(time * 12) * 0.3, 0, Math.PI * 2);
      ctx.fill();

      muzzleY = -29.5;
      flashColor = '#2DD4BF';
      flashStyle = 'arc';
      break;
    }

    case 'singularity_cannon': {
      // Heavy futuristic chassis with open 3-petal chamber suspending a black hole + accretion ring
      ctx.fillStyle = '#1E1B4B';
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 1.05;
      drawRoundedRect(ctx, -4, -19, 8, 19, 1.8);
      ctx.fill();
      ctx.stroke();

      // Three forward containment petals
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(-3.8, -18);
      ctx.lineTo(-5.8, -28.5);
      ctx.lineTo(-3.4, -27);
      ctx.lineTo(-2, -18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(3.8, -18);
      ctx.lineTo(5.8, -28.5);
      ctx.lineTo(3.4, -27);
      ctx.lineTo(2, -18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Floating micro-black hole + tilted accretion ring
      ctx.save();
      ctx.translate(0, -25);
      ctx.rotate(time * 3.5);
      ctx.strokeStyle = '#E879F9';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.2, 2.1, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#020617';
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, -25, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      muzzleY = -30;
      flashColor = '#E879F9';
      flashStyle = 'gravity';
      break;
    }

    case 'tachyon_lance': {
      // Ultra-sleek long superluminal spear-barrel with 3 glowing cyan accelerator rings
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, -2.5, -18, 5, 19, 1.3);
      ctx.fill();
      ctx.stroke();

      // Needle spear barrel
      ctx.fillStyle = '#475569';
      ctx.fillRect(-1.4, -37, 2.8, 20);
      ctx.fillStyle = '#22D3EE';
      ctx.fillRect(-0.6, -38, 1.2, 21);

      // 3 floating accelerator rings
      ctx.strokeStyle = '#CFFAFE';
      ctx.lineWidth = 1.3;
      for (const ry of [-22.5, -27.5, -32.5]) {
        ctx.beginPath();
        ctx.ellipse(0, ry, 3.6, 1.1, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      muzzleY = -39;
      flashColor = '#38BDF8';
      flashStyle = 'rail';
      break;
    }

    case 'astral_helix': {
      // Twin intertwined magenta & cyan energy coils spiraling around central steel rod
      ctx.fillStyle = '#1E1B4B';
      ctx.strokeStyle = '#A78BFA';
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, -2.9, -18, 5.8, 18, 1.4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#475569';
      ctx.fillRect(-1, -30, 2, 13);

      ctx.strokeStyle = '#F472B6';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-2.8, -18);
      ctx.quadraticCurveTo(3.4, -24, -2.8, -30);
      ctx.stroke();

      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(2.8, -18);
      ctx.quadraticCurveTo(-3.4, -24, 2.8, -30);
      ctx.stroke();

      muzzleY = -31.5;
      flashColor = '#A78BFA';
      flashStyle = 'arc';
      break;
    }

    case 'chrono_reaver': {
      // Teal chrono-carbine with rotating golden gyroscopic time-ring chamber + split muzzle
      ctx.fillStyle = '#042F2E';
      ctx.strokeStyle = '#2DD4BF';
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, -3, -17, 6, 17, 1.4);
      ctx.fill();
      ctx.stroke();

      // Rotating gyro ring
      ctx.save();
      ctx.translate(0, -22);
      ctx.rotate(time * 5.5);
      ctx.strokeStyle = '#2DD4BF';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 1.55);
      ctx.stroke();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, 2.5, Math.PI, Math.PI * 2.2);
      ctx.stroke();
      ctx.restore();

      // Twin front chrono-prongs
      ctx.fillStyle = '#334155';
      ctx.fillRect(-2.6, -31, 1.4, 8);
      ctx.fillRect(1.2, -31, 1.4, 8);

      muzzleY = -32;
      flashColor = '#2DD4BF';
      flashStyle = 'cryo';
      break;
    }

    case 'beyond_catalyst': {
      // Ornate prismatic tri-core artifact rifle with golden stabilizer fins
      ctx.fillStyle = '#1E1B4B';
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.15;
      drawRoundedRect(ctx, -3.6, -19, 7.2, 19, 1.6);
      ctx.fill();
      ctx.stroke();

      // Twin wing stabilizers
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(-3.5, -18);
      ctx.lineTo(-6, -26);
      ctx.lineTo(-2.5, -29);
      ctx.lineTo(-1.8, -18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(3.5, -18);
      ctx.lineTo(6, -26);
      ctx.lineTo(2.5, -29);
      ctx.lineTo(1.8, -18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Golden central emitter + tri-core jewels
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(-1.2, -33, 2.4, 15);
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(-2.6, -23, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#E879F9';
      ctx.beginPath();
      ctx.arc(2.6, -23, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, -14, 1.6, 0, Math.PI * 2);
      ctx.fill();

      muzzleY = -34;
      flashColor = '#FDE047';
      flashStyle = 'beam';
      break;
    }

    case 'abyss_disruptor': {
      // Sleek cyan-black twin-rail disruptor carbine with optic sight, breach coil & muzzle stabilizer
      ctx.fillStyle = '#082F49';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.05;
      drawRoundedRect(ctx, -3.2, -18, 6.4, 18, 1.4);
      ctx.fill();
      ctx.stroke();

      // Optic sight housing
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#7DD3FC';
      ctx.lineWidth = 0.85;
      drawRoundedRect(ctx, -2.0, -16, 4.0, 6.5, 1);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(-1.0, -14.5, 2.0, 3.5);

      // Twin parallel disruptor rails + muzzle stabilizer
      ctx.fillStyle = '#334155';
      ctx.fillRect(-2.8, -33, 1.6, 15);
      ctx.fillRect(1.2, -33, 1.6, 15);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(-3.6, -28, 7.2, 1.8);
      ctx.fillStyle = '#E0F2FE';
      ctx.fillRect(-3.2, -33.5, 6.4, 2.2);

      muzzleY = -35;
      flashColor = '#38BDF8';
      flashStyle = 'beam';
      break;
    }

    case 'dark_star_cannon': {
      // Heavy violet-black singularity siege cannon with larger dark core & rotating ring
      ctx.fillStyle = '#1E1B4B';
      ctx.strokeStyle = '#A855F7';
      ctx.lineWidth = 1.15;
      drawRoundedRect(ctx, -4.4, -19, 8.8, 19, 1.8);
      ctx.fill();
      ctx.stroke();

      // Side capacitor fins
      ctx.fillStyle = '#3B0764';
      ctx.fillRect(-5.8, -15, 1.6, 10);
      ctx.fillRect(4.2, -15, 1.6, 10);

      // Heavy wide shroud barrel
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 0.9;
      ctx.fillRect(-3.2, -32, 6.4, 13);
      ctx.strokeRect(-3.2, -32, 6.4, 13);

      // Rotating containment ring + larger dark-star core
      ctx.save();
      ctx.translate(0, -25.5);
      ctx.rotate(time * 2.4);
      ctx.strokeStyle = '#E879F9';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.2, 2.4, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#090414';
      ctx.strokeStyle = '#E9D5FF';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(0, -25.5, 3.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      muzzleY = -34;
      flashColor = '#A855F7';
      flashStyle = 'gravity';
      break;
    }

    case 'pulsar_storm_gun': {
      // High-rate twin-barrel teal pulsar SMG-cannon with dorsal arc rails
      ctx.fillStyle = '#083344';
      ctx.strokeStyle = '#22D3EE';
      ctx.lineWidth = 1.05;
      drawRoundedRect(ctx, -3.5, -17, 7, 17, 1.4);
      ctx.fill();
      ctx.stroke();

      // Side drum energy mags
      ctx.fillStyle = '#164E63';
      ctx.fillRect(-5.2, -11, 1.8, 6);
      ctx.fillRect(3.4, -11, 1.8, 6);

      // Twin high-cycle pulsar barrels
      ctx.fillStyle = '#475569';
      ctx.fillRect(-2.6, -31, 1.7, 14);
      ctx.fillRect(0.9, -31, 1.7, 14);
      ctx.fillStyle = '#22D3EE';
      ctx.fillRect(-1.1, -24, 2.2, 6);

      muzzleY = -32;
      flashColor = '#22D3EE';
      flashStyle = 'arc';
      break;
    }

    case 'crimson_eclipse_blade': {
      // Crimson bayonet-railgun with single asymmetric underbarrel eclipse bayonet matching SVG
      ctx.fillStyle = '#4C0519';
      ctx.strokeStyle = '#FB7185';
      ctx.lineWidth = 1.1;
      drawRoundedRect(ctx, -3.3, -18, 6.6, 18, 1.5);
      ctx.fill();
      ctx.stroke();

      // Crimson core strip
      ctx.fillStyle = '#FDA4AF';
      ctx.fillRect(-1.1, -15, 2.2, 9);

      // Main rifle barrel + single right-side eclipse bayonet blade
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(-2.2, -31, 3.0, 13);
      ctx.fillStyle = '#9F1239';
      ctx.strokeStyle = '#FDA4AF';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(0.8, -18);
      ctx.lineTo(4.2, -26);
      ctx.lineTo(1.2, -35);
      ctx.lineTo(0.8, -31);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      muzzleY = -35;
      flashColor = '#FB7185';
      flashStyle = 'rail';
      break;
    }

    case 'eternity_sovereign': {
      // Supreme Act 6 gold-cyan crown cannon with floating halo ring
      ctx.fillStyle = '#17153B';
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.2;
      drawRoundedRect(ctx, -3.8, -20, 7.6, 20, 1.8);
      ctx.fill();
      ctx.stroke();

      // Floating golden crown-halo rotating around barrel
      ctx.save();
      ctx.translate(0, -24);
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 6.2, 2.6, Math.sin(time * 2) * 0.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Twin cosmic wing-rails
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(-3.6, -19);
      ctx.lineTo(-6.2, -29);
      ctx.lineTo(-2.4, -33);
      ctx.lineTo(-1.8, -19);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(3.6, -19);
      ctx.lineTo(6.2, -29);
      ctx.lineTo(2.4, -33);
      ctx.lineTo(1.8, -19);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Golden central emitter & cyan crown crystal
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(-1.3, -35, 2.6, 16);
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(0, -13, 2.2, 0, Math.PI * 2);
      ctx.fill();

      muzzleY = -36;
      flashColor = '#FDE047';
      flashStyle = 'beam';
      break;
    }

    // ==================== 5 ЭЛИТНЫХ ПУШЕК АЛМАЗНОГО МАГАЗИНА ====================
    case 'star_annihilator': {
      // Heavy photonic cannon with side radiators & glowing solar chamber
      ctx.fillStyle = '#1F1210';
      ctx.strokeStyle = '#FB923C';
      ctx.lineWidth = 1.2;
      drawRoundedRect(ctx, -4.8, -17, 9.6, 21, 2);
      ctx.fill();
      ctx.stroke();
      // Side heat sinks
      ctx.fillStyle = '#431407';
      ctx.fillRect(-6.2, -14, 1.6, 12);
      ctx.fillRect(4.6, -14, 1.6, 12);
      // Glowing solar core chamber
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(0, -8, 2.6, 0, Math.PI * 2);
      ctx.fill();
      // Wide photonic barrel + flash hider
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#FB923C';
      ctx.lineWidth = 1;
      ctx.fillRect(-3.4, -33, 6.8, 16);
      ctx.strokeRect(-3.4, -33, 6.8, 16);
      ctx.fillStyle = '#FB923C';
      ctx.fillRect(-2.0, -34, 4.0, 17);
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(-0.9, -35, 1.8, 18);
      muzzleY = -36;
      flashColor = '#FB923C';
      flashStyle = 'cone';
      break;
    }

    case 'tesla_storm_mk4': {
      ctx.fillStyle = '#0C192C';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.1;
      drawRoundedRect(ctx, -3.5, -14, 7, 18, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(-1.8, -32, 3.6, 18);
      for (const ry of [-18, -23, -28]) {
        ctx.fillStyle = '#E0F2FE';
        ctx.fillRect(-4.5, ry, 9, 1.8);
      }
      muzzleY = -33;
      flashColor = '#38BDF8';
      flashStyle = 'arc';
      break;
    }

    case 'eclipse_prism': {
      ctx.fillStyle = '#1B0E2E';
      ctx.strokeStyle = '#E879F9';
      ctx.lineWidth = 1.1;
      drawRoundedRect(ctx, -3.5, -15, 7, 19, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E879F9';
      ctx.beginPath();
      ctx.moveTo(0, -35);
      ctx.lineTo(3.5, -15);
      ctx.lineTo(-3.5, -15);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-1, -34, 2, 19);
      muzzleY = -35;
      flashColor = '#E879F9';
      flashStyle = 'beam';
      break;
    }

    case 'cryo_reaper': {
      // Twin-barrel cryo gun with visible side nitrogen canister
      ctx.fillStyle = '#083344';
      ctx.strokeStyle = '#67E8F9';
      ctx.lineWidth = 1.1;
      drawRoundedRect(ctx, -4.4, -14, 8.8, 18, 2);
      ctx.fill();
      ctx.stroke();
      // Side liquid nitrogen tank
      ctx.fillStyle = '#0E7490';
      ctx.strokeStyle = '#A5F3FC';
      ctx.lineWidth = 0.9;
      drawRoundedRect(ctx, 4.2, -13, 3.0, 12, 1.4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ECFEFF';
      ctx.fillRect(5.1, -11, 1.2, 8);
      // Twin cryo barrels + cooling collars
      ctx.fillStyle = '#67E8F9';
      ctx.fillRect(-3.6, -32, 2.2, 18);
      ctx.fillRect(1.4, -32, 2.2, 18);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(-4.0, -25, 8.0, 2.2);
      muzzleY = -33;
      flashColor = '#67E8F9';
      flashStyle = 'cryo';
      break;
    }

    case 'quantum_devastator': {
      ctx.fillStyle = '#120824';
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 1.2;
      drawRoundedRect(ctx, -4.5, -16, 9, 20, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1E1B4B';
      ctx.fillRect(-4.2, -36, 2.2, 21);
      ctx.fillRect(2.0, -36, 2.2, 21);
      ctx.fillStyle = '#C084FC';
      ctx.fillRect(-1.5, -36, 3, 21);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-0.6, -36, 1.2, 21);
      muzzleY = -37;
      flashColor = '#C084FC';
      flashStyle = 'gravity';
      break;
    }

    // ==================== 10 УНИКАЛЬНЫХ МОДЕЛЕЙ ПУШЕК АКТОВ 7–10 ====================
    case 'grav_impulsor': {
      ctx.fillStyle = '#0B1D33';
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.15;
      drawRoundedRect(ctx, -4.4, -17, 8.8, 19, 2);
      ctx.fill();
      ctx.stroke();
      // Open gravity prongs + pulsing ring emitter
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(-4.2, -33, 2.0, 16);
      ctx.fillRect(2.2, -33, 2.0, 16);
      ctx.strokeStyle = '#7DD3FC';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(0, -26, 4.8, 2.1, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#E0F2FE';
      ctx.beginPath();
      ctx.arc(0, -33, 2.4, 0, Math.PI * 2);
      ctx.fill();
      muzzleY = -35;
      flashColor = '#38BDF8';
      flashStyle = 'gravity';
      break;
    }

    case 'resonance_carbine': {
      ctx.fillStyle = '#082430';
      ctx.strokeStyle = '#22D3EE';
      ctx.lineWidth = 1.1;
      drawRoundedRect(ctx, -3.4, -17, 6.8, 18, 1.6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#164E63';
      ctx.fillRect(-1.8, -33, 3.6, 16);
      // 3 sonic resonance arcs along barrel
      ctx.strokeStyle = '#67E8F9';
      ctx.lineWidth = 1.2;
      for (const ry of [-21, -26, -31]) {
        ctx.beginPath();
        ctx.arc(0, ry + 2, 4.2, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
      muzzleY = -35;
      flashColor = '#22D3EE';
      flashStyle = 'arc';
      break;
    }

    case 'acid_sprayer': {
      // Industrial bio-sprayer with dual green tanks and wide nozzle
      ctx.fillStyle = '#0B2416';
      ctx.strokeStyle = '#4ADE80';
      ctx.lineWidth = 1.15;
      drawRoundedRect(ctx, -4.0, -16, 8.0, 18, 2);
      ctx.fill();
      ctx.stroke();
      // Dual side bio-canisters
      ctx.fillStyle = '#14532D';
      ctx.strokeStyle = '#86EFAC';
      ctx.lineWidth = 0.9;
      drawRoundedRect(ctx, -6.4, -14, 2.6, 11, 1.2);
      ctx.fill();
      ctx.stroke();
      drawRoundedRect(ctx, 3.8, -14, 2.6, 11, 1.2);
      ctx.fill();
      ctx.stroke();
      // Flared sprayer nozzle
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#4ADE80';
      ctx.beginPath();
      ctx.moveTo(-2.4, -16);
      ctx.lineTo(-4.4, -32);
      ctx.lineTo(4.4, -32);
      ctx.lineTo(2.4, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#86EFAC';
      ctx.fillRect(-3.0, -33, 6.0, 2.0);
      muzzleY = -34;
      flashColor = '#4ADE80';
      flashStyle = 'cone';
      break;
    }

    case 'plasma_trident': {
      // True 3-prong plasma trident in Hero's hands
      ctx.fillStyle = '#2A1208';
      ctx.strokeStyle = '#F97316';
      ctx.lineWidth = 1.15;
      drawRoundedRect(ctx, -4.2, -16, 8.4, 18, 1.8);
      ctx.fill();
      ctx.stroke();
      // Outer splayed prongs
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#F97316';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-3.6, -16);
      ctx.lineTo(-6.2, -32);
      ctx.lineTo(-3.6, -34);
      ctx.lineTo(-2.0, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(3.6, -16);
      ctx.lineTo(6.2, -32);
      ctx.lineTo(3.6, -34);
      ctx.lineTo(2.0, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Central glowing prong
      ctx.fillStyle = '#F97316';
      ctx.fillRect(-1.4, -36, 2.8, 20);
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(-0.6, -37, 1.2, 20);
      muzzleY = -37;
      flashColor = '#F97316';
      flashStyle = 'cone';
      break;
    }

    case 'inferno_rail': {
      // Heavy molten railgun with 4 glowing heat coils
      ctx.fillStyle = '#290C14';
      ctx.strokeStyle = '#FB7185';
      ctx.lineWidth = 1.2;
      drawRoundedRect(ctx, -4.2, -17, 8.4, 19, 1.8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(-3.6, -37, 2.0, 20);
      ctx.fillRect(1.6, -37, 2.0, 20);
      for (const cy of [-21, -26, -31, -35]) {
        ctx.fillStyle = '#F97316';
        ctx.fillRect(-4.4, cy, 8.8, 1.8);
      }
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(-0.8, -38, 1.6, 21);
      muzzleY = -38;
      flashColor = '#F97316';
      flashStyle = 'beam';
      break;
    }

    case 'chrono_rifle': {
      // Sleek sniper chrono-rifle with rotating dial & barrel rings
      ctx.fillStyle = '#1E0B36';
      ctx.strokeStyle = '#C084FC';
      ctx.lineWidth = 1.1;
      drawRoundedRect(ctx, -3.2, -17, 6.4, 19, 1.6);
      ctx.fill();
      ctx.stroke();
      // Rotating chrono dial
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#E9D5FF';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, -11, 3.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(Math.cos(time * 4) * 2.2, -11 + Math.sin(time * 4) * 2.2);
      ctx.stroke();
      // Long thin barrel with 3 floating rings
      ctx.fillStyle = '#C084FC';
      ctx.fillRect(-1.1, -37, 2.2, 20);
      ctx.strokeStyle = '#E9D5FF';
      for (const ry of [-22, -28, -34]) {
        ctx.beginPath();
        ctx.ellipse(0, ry, 3.6, 1.2, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      muzzleY = -38;
      flashColor = '#C084FC';
      flashStyle = 'rail';
      break;
    }

    case 'phase_shotgun': {
      // Wide double-shroud phase shotgun
      ctx.fillStyle = '#260A2E';
      ctx.strokeStyle = '#E879F9';
      ctx.lineWidth = 1.2;
      drawRoundedRect(ctx, -4.8, -16, 9.6, 18, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#F0ABFC';
      ctx.lineWidth = 1;
      ctx.fillRect(-4.2, -31, 3.4, 15);
      ctx.strokeRect(-4.2, -31, 3.4, 15);
      ctx.fillRect(0.8, -31, 3.4, 15);
      ctx.strokeRect(0.8, -31, 3.4, 15);
      ctx.fillStyle = '#F5D0FE';
      ctx.fillRect(-3.2, -32, 1.6, 2.5);
      ctx.fillRect(1.6, -32, 1.6, 2.5);
      muzzleY = -33;
      flashColor = '#E879F9';
      flashStyle = 'cone';
      break;
    }

    case 'void_annihilator': {
      // Heavy siege void cannon with floating dark-matter sphere between pincers
      ctx.fillStyle = '#140726';
      ctx.strokeStyle = '#A855F7';
      ctx.lineWidth = 1.25;
      drawRoundedRect(ctx, -5.0, -17, 10.0, 20, 2.2);
      ctx.fill();
      ctx.stroke();
      // Pincer arms
      ctx.fillStyle = '#1E1B4B';
      ctx.strokeStyle = '#C084FC';
      ctx.beginPath();
      ctx.moveTo(-4.8, -17);
      ctx.lineTo(-6.2, -31);
      ctx.lineTo(-3.4, -33);
      ctx.lineTo(-2.6, -17);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(4.8, -17);
      ctx.lineTo(6.2, -31);
      ctx.lineTo(3.4, -33);
      ctx.lineTo(2.6, -17);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Floating void sphere
      ctx.fillStyle = '#090414';
      ctx.strokeStyle = '#E879F9';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, -30, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      muzzleY = -35;
      flashColor = '#A855F7';
      flashStyle = 'gravity';
      break;
    }

    case 'omega_star_gatling': {
      // True 6-barrel rotating golden gatling using barrelSpin!
      ctx.fillStyle = '#241908';
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 1.2;
      drawRoundedRect(ctx, -5.2, -16, 10.4, 19, 2.2);
      ctx.fill();
      ctx.stroke();
      // Side ammo drum
      ctx.fillStyle = '#78350F';
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 0.9;
      drawRoundedRect(ctx, 4.8, -12, 3.2, 9, 1.4);
      ctx.fill();
      ctx.stroke();
      // 6 rotating golden barrels
      for (let i = 0; i < 6; i++) {
        const ang = barrelSpin * 1.4 + (i * Math.PI) / 3;
        const bx = Math.sin(ang) * 3.6;
        const depth = Math.cos(ang);
        ctx.fillStyle = depth >= 0 ? '#FDE047' : '#B45309';
        ctx.fillRect(bx - 0.75, -36, 1.5, 20);
      }
      // Barrel clamp rings
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 0.9;
      ctx.fillRect(-4.6, -24, 9.2, 2.4);
      ctx.strokeRect(-4.6, -24, 9.2, 2.4);
      ctx.fillRect(-4.6, -33, 9.2, 2.4);
      ctx.strokeRect(-4.6, -33, 9.2, 2.4);
      muzzleY = -37;
      flashColor = '#FDE047';
      flashStyle = 'cone';
      break;
    }

    case 'eternity_blade': {
      // Divine Apex golden light-blade weapon with floating fragments
      ctx.fillStyle = '#1B1606';
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.25;
      drawRoundedRect(ctx, -4.0, -16, 8.0, 18, 2);
      ctx.fill();
      ctx.stroke();
      // Floating golden guard fragments
      const floatShift = Math.sin(time * 4) * 1.1;
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.moveTo(-4.4, -18 + floatShift);
      ctx.lineTo(-7.6, -25 + floatShift);
      ctx.lineTo(-4.0, -28 + floatShift);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(4.4, -18 - floatShift);
      ctx.lineTo(7.6, -25 - floatShift);
      ctx.lineTo(4.0, -28 - floatShift);
      ctx.closePath();
      ctx.fill();
      // Broad golden light-blade emitter
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.moveTo(0, -40);
      ctx.lineTo(3.8, -22);
      ctx.lineTo(2.0, -16);
      ctx.lineTo(-2.0, -16);
      ctx.lineTo(-3.8, -22);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(0, -38);
      ctx.lineTo(1.5, -22);
      ctx.lineTo(0, -17);
      ctx.lineTo(-1.5, -22);
      ctx.closePath();
      ctx.fill();
      muzzleY = -40;
      flashColor = '#FDE047';
      flashStyle = 'beam';
      break;
    }
  }

  // Weapon-specific muzzle flash
  drawWeaponMuzzleFlash(ctx, muzzleY, muzzleFlash, flashColor, flashStyle, time);

  ctx.restore();
}

export function drawGuardianHeroUnit(
  ctx: CanvasRenderingContext2D,
  opts: GuardianHeroRenderOptions
) {
  const {
    skin,
    weaponId,
    x,
    y,
    scale = 1,
    time,
    recoil = 0,
    muzzleFlash = 0,
    muzzleColor = skin.primaryColor,
    barrelHeat = 0,
    barrelSpin = 0,
    tiltRad = 0,
    thrusterPower = 0,
    overdrive = false,
    stasis = false,
    interceptPrimed = false,
    voidRampStacks = 0,
    showShadow = true,
  } = opts;

  const accent = overdrive ? '#FDE047' : stasis ? '#A78BFA' : skin.primaryColor;
  const secondary = overdrive ? '#FBBF24' : skin.secondaryColor;

  ctx.save();
  ctx.translate(x, y);
  if (scale !== 1) ctx.scale(scale, scale);
  if (tiltRad !== 0) ctx.rotate(tiltRad);

  // Ground drop shadow
  if (showShadow) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.58)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 17, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Overdrive golden aura
  if (overdrive) {
    const pulse = 0.65 + Math.sin(time * 14) * 0.25;
    ctx.save();
    const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, 28);
    grad.addColorStop(0, `rgba(253, 224, 71, ${(0.28 * pulse).toFixed(2)})`);
    grad.addColorStop(0.65, `rgba(245, 158, 11, ${(0.16 * pulse).toFixed(2)})`);
    grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#FDE047';
    ctx.globalAlpha = 0.72 * pulse;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Exo-boots / lower leg stance peeking under backpack
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = secondary;
  ctx.lineWidth = 1;
  drawRoundedRect(ctx, -9.5, 9, 5.5, 6.5, 1.5);
  ctx.fill();
  ctx.stroke();
  drawRoundedRect(ctx, 4, 9, 5.5, 6.5, 1.5);
  ctx.fill();
  ctx.stroke();

  // Skin-specific stabilizer wings / fins behind torso
  ctx.save();
  if (skin.wingStyle === 'blade') {
    ctx.fillStyle = skin.hullColor;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-10, -1);
    ctx.lineTo(-24, -10);
    ctx.lineTo(-17, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(10, -1);
    ctx.lineTo(24, -10);
    ctx.lineTo(17, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (skin.wingStyle === 'seraph') {
    // Крио-Серафим: ледяные крылья-кристаллы
    ctx.fillStyle = overdrive ? 'rgba(250, 204, 21, 0.35)' : `${secondary}40`;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.3;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 10, -2);
      ctx.lineTo(s * 25, -6);
      ctx.lineTo(s * 21, 9);
      ctx.lineTo(s * 11, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (skin.wingStyle === 'prismatic') {
    // Вознёсшийся Предела: двойные призматические крылья-грани + парящий ромб-ореол
    ctx.save();
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 1.1;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(18, 0);
    ctx.lineTo(0, 19);
    ctx.lineTo(-18, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
    for (const s of [-1, 1]) {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.25)';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(s * 10, -4);
      ctx.lineTo(s * 27, -12);
      ctx.lineTo(s * 23, -1);
      ctx.lineTo(s * 11, 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(45, 212, 191, 0.32)';
      ctx.strokeStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(s * 10, 2);
      ctx.lineTo(s * 24, 4);
      ctx.lineTo(s * 18, 13);
      ctx.lineTo(s * 10, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (skin.wingStyle === 'crown' && skin.id === 'raid_vanguard') {
    // Хищник Глубин: хищные обсидиановые плавники-клыки с янтарными гранями
    for (const s of [-1, 1]) {
      ctx.fillStyle = '#1C1107';
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(s * 9, -4);
      ctx.lineTo(s * 25, -14);
      ctx.lineTo(s * 20, -2);
      ctx.lineTo(s * 26, 6);
      ctx.lineTo(s * 14, 11);
      ctx.lineTo(s * 9, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(s * 12, -3);
      ctx.lineTo(s * 22, -10);
      ctx.stroke();
    }
  } else if (skin.wingStyle === 'crown') {
    ctx.fillStyle = `${accent}33`;
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-10, -2);
    ctx.lineTo(-21, -13);
    ctx.lineTo(-15, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(10, -2);
    ctx.lineTo(21, -13);
    ctx.lineTo(15, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (skin.wingStyle === 'phantom') {
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(0, 1, 20, Math.PI * 0.78, Math.PI * 1.22);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 1, 20, -Math.PI * 0.22, Math.PI * 0.22);
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else if (skin.wingStyle === 'stealth') {
    // Кибер-Призрак: угловатые стелс-стабилизаторы с бирюзовой окантовкой
    ctx.fillStyle = '#090D16';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.3;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 9, -2);
      ctx.lineTo(s * 22, 4);
      ctx.lineTo(s * 18, 12);
      ctx.lineTo(s * 9, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (skin.wingStyle === 'centurion') {
    // Багровый Центурион: массивные угловатые имперские щиты
    ctx.fillStyle = skin.hullColor;
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 1.5;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 9, -5);
      ctx.lineTo(s * 21, -8);
      ctx.lineTo(s * 23, 6);
      ctx.lineTo(s * 11, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (skin.wingStyle === 'praetorian') {
    // Золотой Преторианец: парадные ромбовидные щиты-крылья с золотой филигранью
    for (const s of [-1, 1]) {
      ctx.fillStyle = '#2B1F09';
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(s * 9, -7);
      ctx.lineTo(s * 23, -12);
      ctx.lineTo(s * 26, 0);
      ctx.lineTo(s * 19, 10);
      ctx.lineTo(s * 10, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(s * 12, -4);
      ctx.lineTo(s * 22, 0);
      ctx.lineTo(s * 14, 6);
      ctx.stroke();
    }
  } else if (skin.wingStyle === 'wolf') {
    // Арктический Волк: острые морозные гребни-стабилизаторы
    ctx.fillStyle = 'rgba(224, 242, 254, 0.35)';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.4;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 9, -3);
      ctx.lineTo(s * 24, -10);
      ctx.lineTo(s * 19, 0);
      ctx.lineTo(s * 22, 9);
      ctx.lineTo(s * 10, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (skin.wingStyle === 'toxic') {
    // Токсичный Жнец: парные кислотные энерготрубки за спиной
    ctx.strokeStyle = '#84CC16';
    ctx.lineWidth = 2.6;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(s * 12, 3, 7, 0, Math.PI * 1.4);
      ctx.stroke();
    }
  } else if (skin.wingStyle === 'valkyrie') {
    // Валькирия Пустоты: раскрытые кристаллические крылья
    ctx.fillStyle = 'rgba(168, 85, 247, 0.38)';
    ctx.strokeStyle = '#E879F9';
    ctx.lineWidth = 1.4;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 9, -2);
      ctx.lineTo(s * 28, -11);
      ctx.lineTo(s * 24, 2);
      ctx.lineTo(s * 19, 11);
      ctx.lineTo(s * 10, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (skin.wingStyle === 'titan') {
    // Солнечный Титан: тяжёлый двойной плазменный ранец с ребрами
    ctx.fillStyle = '#271A12';
    ctx.strokeStyle = '#F97316';
    ctx.lineWidth = 1.5;
    for (const s of [-1, 1]) {
      drawRoundedRect(ctx, s > 0 ? 10 : -20, -4, 10, 14, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(s > 0 ? 13 : -17, -1, 4, 8);
      ctx.fillStyle = '#271A12';
    }
  } else if (skin.wingStyle === 'ronin') {
    // Неоновый Ронин / Молния Полигона: голографический шарф; у Неонового Ронина — дополнительные лезвия-наплечники
    const wave = Math.sin(time * 7) * 4;
    ctx.fillStyle = skin.id === 'neon_ronin' ? 'rgba(236, 72, 153, 0.58)' : 'rgba(34, 211, 238, 0.45)';
    ctx.strokeStyle = skin.secondaryColor;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-6, 5);
    ctx.quadraticCurveTo(-14 + wave, 16, -22 + wave * 1.3, 24);
    ctx.lineTo(-14 + wave * 1.1, 26);
    ctx.quadraticCurveTo(-8 + wave * 0.6, 17, 2, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (skin.id === 'neon_ronin') {
      // Парные неоновые лезвия-наплечники
      for (const s of [-1, 1]) {
        ctx.fillStyle = '#1E0B26';
        ctx.strokeStyle = '#EC4899';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(s * 10, -4);
        ctx.lineTo(s * 25, -13);
        ctx.lineTo(s * 21, -3);
        ctx.lineTo(s * 11, 1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
  } else if (skin.wingStyle === 'singularity') {
    // Сингулярность / Владыка Бездны: вращающиеся гравитационные кольца; у Сингулярности — грави-аура и тёмное ядро поверх ранца
    ctx.save();
    ctx.translate(0, 2);
    if (skin.id === 'singularity_suit') {
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = '#A855F7';
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.rotate(time * 1.8);
    ctx.strokeStyle = skin.primaryColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 8, 0.3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = skin.secondaryColor;
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 8, -0.9, 0, Math.PI * 2);
    ctx.stroke();
    if (skin.id === 'singularity_suit') {
      // Видимое тёмное ядро-сингулярность с аккреционным ободком
      ctx.fillStyle = '#03010A';
      ctx.strokeStyle = '#E879F9';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 5, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  } else if (skin.wingStyle === 'chrono') {
    // Хроно-Страж: парящее энергокольцо времени за спиной
    ctx.save();
    ctx.translate(0, 1);
    ctx.strokeStyle = '#22D3EE';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(time * 2.2);
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.fillStyle = i % 2 === 0 ? '#FDE047' : '#22D3EE';
      ctx.fillRect(-1.5, -23.5, 3, 5);
    }
    ctx.restore();
  }
  ctx.restore();

  // Jetpack / Reactor Backpack with armored bevels & dual thruster nozzles
  ctx.fillStyle = '#0B1221';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.25;
  drawRoundedRect(ctx, -9, 1.5, 18, 11, 2.6);
  ctx.fill();
  ctx.stroke();

  // Top metallic bevel highlight & side cooling vents on backpack
  ctx.fillStyle = 'rgba(226, 232, 240, 0.14)';
  ctx.fillRect(-7.5, 2.3, 15, 2.2);
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(-7.8, 5.2, 2.2, 5.5);
  ctx.fillRect(5.6, 5.2, 2.2, 5.5);

  // Twin reactor nozzles & layered reactive thrust plumes (0 shadowBlur, Mach shock rings)
  const flameScale = 0.42 + thrusterPower * 1.05 + (overdrive ? 0.5 : 0);
  const flameFlicker = 1 + Math.sin(time * 32) * 0.14 + Math.cos(time * 47) * 0.08;
  const flameH = (5.5 + thrusterPower * 5.2) * flameScale * flameFlicker;
  for (const nx of [-5.2, 5.2]) {
    // Beveled metallic nozzle bell
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(nx - 2.3, 11.8);
    ctx.lineTo(nx + 2.3, 11.8);
    ctx.lineTo(nx + 2.9, 14.5);
    ctx.lineTo(nx - 2.9, 14.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Outer translucent jet wake
    ctx.save();
    ctx.globalAlpha = 0.24 + thrusterPower * 0.22;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(nx - 2.9, 14.5);
    ctx.lineTo(nx, 14.5 + flameH * 1.45);
    ctx.lineTo(nx + 2.9, 14.5);
    ctx.closePath();
    ctx.fill();

    // Mid plasma thrust cone
    ctx.globalAlpha = 0.78;
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.moveTo(nx - 2.1, 14.4);
    ctx.lineTo(nx, 14.4 + flameH);
    ctx.lineTo(nx + 2.1, 14.4);
    ctx.closePath();
    ctx.fill();

    // Incandescent white inner core
    ctx.globalAlpha = 0.96;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(nx - 1.1, 14.3);
    ctx.lineTo(nx, 14.3 + flameH * 0.58);
    ctx.lineTo(nx + 1.1, 14.3);
    ctx.closePath();
    ctx.fill();

    // Mach shock diamond ring on high thrust / overdrive
    if (thrusterPower > 0.18 || overdrive) {
      ctx.globalAlpha = 0.65;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.ellipse(nx, 14.5 + flameH * 0.45, 2.2, 0.9, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Lateral RCS maneuvering micro-jets when banking during lane switch
  if (Math.abs(tiltRad) > 0.03) {
    const rcsSide = tiltRad > 0 ? -1 : 1;
    const rcsStrength = Math.min(1, Math.abs(tiltRad) * 6.5);
    ctx.save();
    ctx.globalAlpha = 0.65 * rcsStrength;
    ctx.fillStyle = '#BAE6FD';
    ctx.beginPath();
    ctx.moveTo(rcsSide * 10, 5.5);
    ctx.lineTo(rcsSide * (15 + rcsStrength * 7), 7.2);
    ctx.lineTo(rcsSide * 10, 8.8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Central reactor core vent on pack (layered glow, 0 shadowBlur)
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(0, 7, 4.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = interceptPrimed ? '#FDE047' : skin.coreColor;
  ctx.beginPath();
  ctx.arc(0, 7, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Left Exo-Arm & Gauntlet (stabilizing / forward guard)
  ctx.fillStyle = skin.hullColor;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.2;
  drawRoundedRect(ctx, -11.5, -10.5, 4.8, 12.5, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(-10.8, -9.8, 1.5, 9.5);
  ctx.fillStyle = secondary;
  ctx.fillRect(-10.5, -12, 3, 2.5);

  // Right Exo-Arm gripping Equipped Weapon (responds to crisp barrel recoil)
  ctx.fillStyle = skin.hullColor;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.2;
  drawRoundedRect(ctx, 4.5, -9.5 + recoil * 0.85, 4.8, 12, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(5.2, -8.8 + recoil * 0.85, 1.4, 9);

  // Equipped Weapon in Right Hand
  drawEquippedGuardianWeapon(
    ctx,
    weaponId,
    time,
    recoil,
    muzzleFlash,
    muzzleColor,
    barrelHeat,
    barrelSpin,
    voidRampStacks,
    accent
  );

  // Torso Armor Plate with sculpted 2.5D bevels & panel seams
  ctx.fillStyle = skin.hullColor;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -10.5);
  ctx.lineTo(10.8, -4.2);
  ctx.lineTo(8.8, 6.2);
  ctx.lineTo(-8.8, 6.2);
  ctx.lineTo(-10.8, -4.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Upper illuminated chest bevel plate
  ctx.fillStyle = 'rgba(226, 232, 240, 0.12)';
  ctx.beginPath();
  ctx.moveTo(0, -9.6);
  ctx.lineTo(9.4, -3.9);
  ctx.lineTo(5.6, -1.2);
  ctx.lineTo(-5.6, -1.2);
  ctx.lineTo(-9.4, -3.9);
  ctx.closePath();
  ctx.fill();

  // Lower abdominal dark armor seam
  ctx.strokeStyle = 'rgba(2, 6, 23, 0.65)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-6.8, 1.8);
  ctx.lineTo(6.8, 1.8);
  ctx.stroke();

  // Armored Shoulder Pauldrons (left & right, right pauldron kicks back slightly with recoil)
  for (const dir of [-1, 1]) {
    const pRecoil = dir === 1 ? recoil * 0.45 : 0;
    ctx.save();
    ctx.translate(0, pRecoil);
    ctx.scale(dir, 1);
    ctx.fillStyle = skin.hullColor;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(7.4, -7.2);
    ctx.lineTo(14.8, -3.5);
    ctx.lineTo(13.2, 4.6);
    ctx.lineTo(7, 3.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pauldron top specular bevel
    ctx.fillStyle = 'rgba(241, 245, 249, 0.16)';
    ctx.beginPath();
    ctx.moveTo(7.8, -6.5);
    ctx.lineTo(13.9, -3.3);
    ctx.lineTo(11.6, -1.6);
    ctx.lineTo(7.6, -3.8);
    ctx.closePath();
    ctx.fill();

    // Pauldron luminous trim stripe + micro-rivet
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(9, -4.4);
    ctx.lineTo(13, -1.4);
    ctx.stroke();
    ctx.fillStyle = '#94A3B8';
    ctx.beginPath();
    ctx.arc(11.2, 2.2, 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Central Coreward Chest Reactor Node (pulsing core + containment ring)
  const corePulse = 0.85 + Math.sin(time * 8) * 0.15;
  ctx.save();
  ctx.fillStyle = secondary;
  ctx.fillRect(-1.1, -6.8, 2.2, 11.4);
  ctx.globalAlpha = 0.32 * corePulse;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(0, 0.4, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(0, 0.4, 2.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = interceptPrimed ? '#FDE047' : '#FFFFFF';
  ctx.beginPath();
  ctx.arc(0, 0.4, 1.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Detailed Exo-Helmet + Side Comms + Crown Bevel + Glowing Visor
  ctx.fillStyle = '#0B1120';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, -5, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Side helmet comms pods
  ctx.fillStyle = '#1E293B';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 0.9;
  ctx.fillRect(-7.5, -6.4, 1.8, 3.2);
  ctx.strokeRect(-7.5, -6.4, 1.8, 3.2);
  ctx.fillRect(5.7, -6.4, 1.8, 3.2);
  ctx.strokeRect(5.7, -6.4, 1.8, 3.2);

  // Specular dome highlight on helmet crown
  ctx.fillStyle = 'rgba(248, 250, 252, 0.16)';
  ctx.beginPath();
  ctx.ellipse(-1.4, -3.2, 2.8, 1.5, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Helmet crest / crown detail
  ctx.fillStyle = skin.hullColor;
  ctx.fillRect(-1.8, -11.2, 3.6, 5.6);

  // Subtle visor ambient glow halo (0 shadowBlur)
  const visorColor = interceptPrimed ? '#FDE047' : overdrive ? '#FEF08A' : skin.coreColor;
  ctx.save();
  ctx.globalAlpha = 0.24;
  ctx.fillStyle = visorColor;
  ctx.beginPath();
  ctx.ellipse(0, -8.2, 5.8, 2.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = visorColor;
  if (skin.wingStyle === 'blade' || skin.wingStyle === 'crown') {
    // V-slit visor
    ctx.beginPath();
    ctx.moveTo(-4.6, -7.2);
    ctx.lineTo(0, -10.5);
    ctx.lineTo(4.6, -7.2);
    ctx.lineTo(0, -8.5);
    ctx.closePath();
    ctx.fill();
  } else if (skin.wingStyle === 'phantom') {
    // Twin stealth optics
    ctx.beginPath();
    ctx.arc(-2.3, -8.2, 1.3, 0, Math.PI * 2);
    ctx.arc(2.3, -8.2, 1.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (skin.wingStyle === 'prismatic' || skin.wingStyle === 'chrono' || skin.wingStyle === 'singularity') {
    // Triad prismatic / chrono visor
    ctx.beginPath();
    ctx.moveTo(-4.5, -7.5);
    ctx.lineTo(0, -11.2);
    ctx.lineTo(4.5, -7.5);
    ctx.lineTo(2.4, -6.5);
    ctx.lineTo(-2.4, -6.5);
    ctx.closePath();
    ctx.fill();
  } else if (skin.wingStyle === 'centurion') {
    // Багровый Центурион: имперский продольный гребень + узкая Т-прорезь визора
    ctx.fillStyle = skin.secondaryColor;
    ctx.fillRect(-1.4, -13.5, 2.8, 7.5);
    ctx.fillStyle = visorColor;
    ctx.fillRect(-4.4, -8.4, 8.8, 2.1);
  } else if (skin.wingStyle === 'praetorian') {
    // Золотой Преторианец: парадный двузубый венец-корона на шлеме + золотой визор
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.moveTo(-4.2, -10.5);
    ctx.lineTo(-2.4, -14.5);
    ctx.lineTo(0, -11.5);
    ctx.lineTo(2.4, -14.5);
    ctx.lineTo(4.2, -10.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = visorColor;
    ctx.fillRect(-4.6, -8.6, 9.2, 2.2);
  } else if (skin.wingStyle === 'toxic') {
    // Токсичный Жнец: двойной визор + маска-респиратор с кислотными фильтрами
    ctx.fillStyle = visorColor;
    ctx.fillRect(-4.6, -8.8, 3.6, 1.9);
    ctx.fillRect(1.0, -8.8, 3.6, 1.9);
    // Маска-респиратор
    ctx.fillStyle = '#142611';
    ctx.strokeStyle = '#84CC16';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(-4.2, -10.6, 2.1, 0, Math.PI * 2);
    ctx.arc(4.2, -10.6, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#BEF264';
    ctx.fillRect(-1.8, -11.3, 3.6, 1.6);
  } else if (skin.wingStyle === 'stealth' || skin.wingStyle === 'ronin') {
    // Кибер-визор с двойной светящейся полосой
    ctx.fillStyle = visorColor;
    ctx.fillRect(-4.6, -8.8, 3.8, 1.9);
    ctx.fillRect(0.8, -8.8, 3.8, 1.9);
  } else {
    // Tactical curved visor arc
    ctx.beginPath();
    ctx.arc(0, -5.2, 4.9, Math.PI * 1.15, Math.PI * 1.85);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = visorColor;
    ctx.stroke();
  }

  ctx.restore();
}
