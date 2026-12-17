import React, { useEffect, useRef } from 'react';

interface ActVictoryBackdropProps {
  actNumber: number;
}

interface ActPalette {
  bgTop: string;
  bgBottom: string;
  primary: string;
  secondary: string;
  gold: string;
}

const ACT_PALETTES: Record<number, ActPalette> = {
  1: { bgTop: '#061524', bgBottom: '#040914', primary: '#2DD4BF', secondary: '#38BDF8', gold: '#FDE047' },
  2: { bgTop: '#051A1C', bgBottom: '#040B12', primary: '#10B981', secondary: '#22D3EE', gold: '#FDE047' },
  3: { bgTop: '#1F0A14', bgBottom: '#09050D', primary: '#FB7185', secondary: '#F59E0B', gold: '#FCD34D' },
  4: { bgTop: '#160B29', bgBottom: '#070512', primary: '#A855F7', secondary: '#E879F9', gold: '#FDE047' },
  5: { bgTop: '#09152E', bgBottom: '#040814', primary: '#38BDF8', secondary: '#818CF8', gold: '#FDE047' },
  6: { bgTop: '#20100A', bgBottom: '#09060A', primary: '#FB923C', secondary: '#38BDF8', gold: '#FDE047' },
  7: { bgTop: '#11102B', bgBottom: '#060612', primary: '#818CF8', secondary: '#F59E0B', gold: '#FDE047' },
  8: { bgTop: '#1E0A0E', bgBottom: '#070D0A', primary: '#EF4444', secondary: '#84CC16', gold: '#FACC15' },
  9: { bgTop: '#18102A', bgBottom: '#080612', primary: '#C084FC', secondary: '#E2E8F0', gold: '#FDE047' },
  10: { bgTop: '#120C1F', bgBottom: '#05050A', primary: '#FDE047', secondary: '#38BDF8', gold: '#FEF08A' },
};

export const ActVictoryBackdrop: React.FC<ActVictoryBackdropProps> = ({ actNumber }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const act = Math.max(1, Math.min(10, Math.floor(actNumber || 1)));
    const palette = ACT_PALETTES[act] || ACT_PALETTES[1];
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    // 2 parallax star layers
    const stars = Array.from({ length: 58 }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: i % 3 === 0 ? 1.5 : 0.9,
      speed: i % 2 === 0 ? 7 : 15,
      alpha: 0.14 + Math.random() * 0.32,
      twinkleOffset: Math.random() * Math.PI * 2,
    }));

    // Act-specific floating elements (crystals, monolith shards, spores, debris, etc.)
    const motifs = Array.from({ length: 24 }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 16,
      vy: (act === 3 ? 1 : -1) * (12 + Math.random() * 24),
      size: 4 + Math.random() * 9,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 1.1,
      phase: Math.random() * Math.PI * 2,
      color: i % 2 === 0 ? palette.primary : i % 3 === 0 ? palette.gold : palette.secondary,
    }));

    // Rising triumph sparks
    const risingSparks = Array.from({ length: 34 }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vy: 14 + Math.random() * 26,
      vx: (Math.random() - 0.5) * 10,
      r: 1.1 + Math.random() * 2.0,
      color: i % 2 === 0 ? palette.gold : palette.primary,
      phase: Math.random() * Math.PI * 2,
    }));

    // Initial victory burst (28 sparks from emblem area)
    const originX = width * 0.5;
    const originY = Math.min(180, height * 0.22);
    const burstSparks = Array.from({ length: 28 }, (_, i) => {
      const ang = (Math.PI * 2 * i) / 28 + (Math.random() - 0.5) * 0.2;
      const spd = 95 + Math.random() * 175;
      return {
        x: originX,
        y: originY,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 1.8 + Math.random() * 2.2,
        color: i % 2 === 0 ? palette.gold : palette.primary,
        life: 1.45,
        maxLife: 1.45,
      };
    });

    let elapsed = 0;
    let lastTs = performance.now();
    let rafId = 0;

    const render = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
      lastTs = ts;
      elapsed += dt;

      const cx = width * 0.5;
      const emblemY = Math.min(180, height * 0.22);
      const centerY = height * 0.45;
      const minDim = Math.min(width, height);

      // 1. Deep cosmic gradient backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, palette.bgTop);
      bg.addColorStop(1, palette.bgBottom);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // 2. Parallax starfield
      for (const s of stars) {
        s.y -= s.speed * dt;
        if (s.y < -4) {
          s.y = height + 4;
          s.x = Math.random() * width;
        }
        const twinkle = 0.65 + 0.35 * Math.sin(elapsed * 2.2 + s.twinkleOffset);
        ctx.globalAlpha = s.alpha * twinkle;
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(s.x, s.y, s.r, s.r);
      }

      // 3. Unique Act-Specific Thematic Animation Layer (zero shadowBlur)
      ctx.save();
      if (act === 1) {
        // ACT 1: Perimeter Radar Grid + Rotating Scan Sweep
        for (let r = 1; r <= 4; r++) {
          ctx.strokeStyle = palette.primary;
          ctx.globalAlpha = 0.09;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(cx, centerY, minDim * 0.16 * r, 0, Math.PI * 2);
          ctx.stroke();
        }
        const sweepAng = elapsed * 0.7;
        ctx.fillStyle = palette.primary;
        ctx.globalAlpha = 0.08;
        ctx.beginPath();
        ctx.moveTo(cx, centerY);
        ctx.arc(cx, centerY, minDim * 0.68, sweepAng, sweepAng + 0.55);
        ctx.closePath();
        ctx.fill();
      } else if (act === 2) {
        // ACT 2: Drifting Emerald/Cyan Crystals + Energy Arcs
        for (const m of motifs) {
          m.y += m.vy * dt;
          m.x += m.vx * dt;
          m.angle += m.spin * dt;
          if (m.y < -20) { m.y = height + 20; m.x = Math.random() * width; }
          ctx.save();
          ctx.translate(m.x, m.y);
          ctx.rotate(m.angle);
          ctx.globalAlpha = 0.18;
          ctx.strokeStyle = m.color;
          ctx.fillStyle = m.color;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(0, -m.size);
          ctx.lineTo(m.size * 0.6, 0);
          ctx.lineTo(0, m.size);
          ctx.lineTo(-m.size * 0.6, 0);
          ctx.closePath();
          ctx.fill();
          ctx.globalAlpha = 0.32;
          ctx.stroke();
          ctx.restore();
        }
      } else if (act === 3) {
        // ACT 3: Falling Monolith Shards + Crimson/Amber Embers
        for (const m of motifs) {
          m.y += m.vy * dt;
          m.x += (m.vx + Math.sin(elapsed + m.phase) * 6) * dt;
          m.angle += m.spin * dt;
          if (m.y > height + 20) { m.y = -20; m.x = Math.random() * width; }
          ctx.save();
          ctx.translate(m.x, m.y);
          ctx.rotate(m.angle);
          ctx.globalAlpha = 0.22;
          ctx.fillStyle = '#1E1B2E';
          ctx.strokeStyle = m.color;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(-m.size, -m.size * 0.5);
          ctx.lineTo(m.size * 0.8, -m.size * 0.7);
          ctx.lineTo(m.size, m.size * 0.6);
          ctx.lineTo(-m.size * 0.5, m.size * 0.8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      } else if (act === 4) {
        // ACT 4: Pulsing Rift Heart Spiral Vortex
        ctx.translate(cx, centerY);
        ctx.rotate(elapsed * 0.25);
        for (let arm = 0; arm < 3; arm++) {
          ctx.save();
          ctx.rotate((Math.PI * 2 * arm) / 3);
          ctx.strokeStyle = arm === 0 ? palette.primary : palette.secondary;
          ctx.globalAlpha = 0.14;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          for (let t = 0; t < 32; t++) {
            const a = t * 0.22;
            const r = 18 + t * (minDim * 0.02);
            const px = Math.cos(a) * r;
            const py = Math.sin(a) * r;
            if (t === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
          ctx.restore();
        }
      } else if (act === 5) {
        // ACT 5: Astral Aurora Ribbons + Rotating Hex Facets
        for (let band = 0; band < 3; band++) {
          ctx.strokeStyle = band % 2 === 0 ? palette.primary : palette.secondary;
          ctx.globalAlpha = 0.09;
          ctx.lineWidth = 28;
          ctx.beginPath();
          const baseY = height * (0.28 + band * 0.2);
          for (let x = 0; x <= width; x += 28) {
            const y = baseY + Math.sin(x * 0.012 + elapsed * 0.9 + band * 1.5) * 28;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      } else if (act === 6) {
        // ACT 6: Solar Corona & Prominence Arcs
        ctx.translate(cx, emblemY + 30);
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI * 2 * k) / 6 + elapsed * 0.15;
          ctx.strokeStyle = k % 2 === 0 ? palette.primary : palette.gold;
          ctx.globalAlpha = 0.12;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, minDim * (0.26 + (k % 3) * 0.12), a, a + 1.1);
          ctx.stroke();
        }
      } else if (act === 7) {
        // ACT 7: Tilted Gravity Orbits with Orbiting Station Debris
        ctx.translate(cx, centerY);
        for (let o = 0; o < 3; o++) {
          ctx.save();
          ctx.rotate(-0.4 + o * 0.42);
          const rx = minDim * (0.34 + o * 0.12);
          const ry = rx * 0.36;
          ctx.strokeStyle = o % 2 === 0 ? palette.primary : palette.secondary;
          ctx.globalAlpha = 0.13;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
          const pAng = elapsed * (0.6 - o * 0.12) + o * 2;
          ctx.fillStyle = palette.gold;
          ctx.globalAlpha = 0.45;
          ctx.beginPath();
          ctx.arc(Math.cos(pAng) * rx, Math.sin(pAng) * ry, 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else if (act === 8) {
        // ACT 8: Rising Acid Spores & Forge Heat Glow
        const heat = ctx.createLinearGradient(0, height * 0.6, 0, height);
        heat.addColorStop(0, 'rgba(0,0,0,0)');
        heat.addColorStop(1, palette.primary);
        ctx.globalAlpha = 0.14;
        ctx.fillStyle = heat;
        ctx.fillRect(0, height * 0.6, width, height * 0.4);
        for (const m of motifs) {
          m.y += m.vy * dt;
          m.x += Math.sin(elapsed * 1.4 + m.phase) * 14 * dt;
          if (m.y < -16) { m.y = height + 16; m.x = Math.random() * width; }
          ctx.globalAlpha = 0.24;
          ctx.fillStyle = m.color;
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.size * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (act === 9) {
        // ACT 9: Rotating Chrono Dial & Time Hands
        ctx.translate(cx, centerY);
        const dialR = minDim * 0.42;
        ctx.strokeStyle = palette.primary;
        ctx.globalAlpha = 0.14;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, dialR, 0, Math.PI * 2);
        ctx.stroke();
        for (let tick = 0; tick < 12; tick++) {
          const a = (Math.PI * 2 * tick) / 12;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * (dialR - 10), Math.sin(a) * (dialR - 10));
          ctx.lineTo(Math.cos(a) * dialR, Math.sin(a) * dialR);
          ctx.stroke();
        }
        ctx.strokeStyle = palette.gold;
        ctx.globalAlpha = 0.22;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(elapsed * 0.5) * dialR * 0.72, Math.sin(elapsed * 0.5) * dialR * 0.72);
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(-elapsed * 0.18) * dialR * 0.48, Math.sin(-elapsed * 0.18) * dialR * 0.48);
        ctx.stroke();
      } else {
        // ACT 10: Golden Star Singularity with 8 Radiating Triumph Rays
        ctx.translate(cx, emblemY + 20);
        for (let k = 0; k < 8; k++) {
          const a = (Math.PI * 2 * k) / 8 + elapsed * 0.12;
          ctx.save();
          ctx.rotate(a);
          const grad = ctx.createLinearGradient(0, 0, minDim * 0.9, 0);
          grad.addColorStop(0, k % 2 === 0 ? palette.gold : palette.secondary);
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = 0.09;
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(minDim * 0.9, -22);
          ctx.lineTo(minDim * 0.9, 22);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }
      ctx.restore();

      // 4. Rising triumph sparks
      for (const sp of risingSparks) {
        sp.y -= sp.vy * dt;
        sp.x += (sp.vx + Math.sin(elapsed * 1.5 + sp.phase) * 8) * dt;
        if (sp.y < -8) {
          sp.y = height + 8;
          sp.x = Math.random() * width;
        }
        const flick = 0.45 + 0.55 * Math.sin(elapsed * 3.5 + sp.phase);
        ctx.globalAlpha = 0.52 * flick;
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Initial victory shockwave pulse & spark burst (0.0 - 1.5s)
      if (elapsed < 1.5) {
        const t = elapsed / 1.5;
        const ease = 1 - Math.pow(1 - t, 3);
        const waveR = 24 + ease * Math.max(width, height) * 0.68;
        ctx.save();
        ctx.globalAlpha = (1 - t) * 0.42;
        ctx.strokeStyle = palette.gold;
        ctx.lineWidth = 3 * (1 - t * 0.6);
        ctx.beginPath();
        ctx.arc(cx, emblemY, waveR, 0, Math.PI * 2);
        ctx.stroke();

        const flashR = 140 + ease * 180;
        const rad = ctx.createRadialGradient(cx, emblemY, 0, cx, emblemY, flashR);
        rad.addColorStop(0, palette.primary);
        rad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = (1 - t) * 0.24;
        ctx.fillStyle = rad;
        ctx.beginPath();
        ctx.arc(cx, emblemY, flashR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      for (const b of burstSparks) {
        if (b.life <= 0) continue;
        b.life -= dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vx *= Math.pow(0.22, dt);
        b.vy *= Math.pow(0.22, dt);
        ctx.globalAlpha = Math.max(0, (b.life / b.maxLife) * 0.85);
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [actNumber]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-0 block h-full w-full"
    />
  );
};
