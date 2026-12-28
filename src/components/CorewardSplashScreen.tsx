import React, { useEffect, useMemo, useRef, useState } from 'react';
import { APP_VERSION } from '../config/appVersion';

interface CorewardSplashScreenProps {
  onDone: () => void;
}

const TACTICAL_TIPS: readonly string[] = [
  'Совет: мгновенная смена линии заряжает «Перехват» — мощный пробивной выстрел по ближайшей цели.',
  'Совет: в «Лаборатории Ульт» открываются 10 уникальных Ульт Героя для Обороны базы.',
  'Совет: «Блиц-прорыв» идёт без пауз и карт — усиливайтесь за боевое золото прямо на ходу!',
  'Совет: комбинируйте Крио-заморозку и Плазменный шквал для разрушительных комбо-реакций.',
  'Совет: «Разлом дня» приносит ежедневные Алмазы и адаптирует сложность под вашу прокачку.',
  'Совет: улучшайте здания Базы до Ур. 10 и 15, чтобы открыть постоянные Модули Мастерства.',
  'Совет: в Обороне базы бросайте Отвлекающую ловушку, затем накрывайте скопление врагов Бомбой.',
  'Совет: копите Овердрайв ядра под фазы уязвимости Босса для взрывного урона ×1.6.',
];

interface SplashParticle {
  kind: 'dust' | 'spark_cyan' | 'spark_crimson';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
}

interface SplashStar {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  tint: string;
}

/**
 * Атмосферный загрузочный экран Coreward / «Рубеж: Хроники Разлома» (9:16).
 * - Сохраняет ключевой арт Героя, луча и Босса (`splash-screen.jpg`) с бесшовной интеграцией.
 * - Строго 0 вызовов `ctx.shadowBlur`, лимит <= 32 частиц, стабильные 60 FPS на Android.
 */
export const CorewardSplashScreen: React.FC<CorewardSplashScreenProps> = ({ onDone }) => {
  const [progress, setProgress] = useState(20);
  const [fading, setFading] = useState(false);
  const [artLoaded, setArtLoaded] = useState(false);
  const [fontsLoaded, setFontsLoaded] = useState(false);
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const vfxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const artDimsRef = useRef<{ nw: number; nh: number }>({ nw: 900, nh: 1600 });

  const tacticalTip = useMemo(
    () => TACTICAL_TIPS[Math.floor(Math.random() * TACTICAL_TIPS.length)],
    []
  );

  const statusText =
    progress < 45
      ? 'Инициализация ядра Бастиона...'
      : progress < 90
        ? 'Синхронизация систем Разлома...'
        : 'Рубеж готов к бою';

  useEffect(() => {
    let active = true;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready
        .then(() => {
          if (active) setFontsLoaded(true);
        })
        .catch(() => {
          if (active) setFontsLoaded(true);
        });
    } else {
      setFontsLoaded(true);
    }
    const fallbackTimer = window.setTimeout(() => {
      if (active) {
        setFontsLoaded(true);
        setArtLoaded(true);
      }
    }, 1500);
    return () => {
      active = false;
      window.clearTimeout(fallbackTimer);
    };
  }, []);

  useEffect(() => {
    const nextPct = 20 + (fontsLoaded ? 35 : 0) + (artLoaded ? 45 : 0);
    setProgress((prev) => Math.max(prev, Math.min(100, nextPct)));
    if (fontsLoaded && artLoaded) {
      const tFade = window.setTimeout(() => setFading(true), 420);
      const tDone = window.setTimeout(() => onDone(), 780);
      return () => {
        window.clearTimeout(tFade);
        window.clearTimeout(tDone);
      };
    }
  }, [fontsLoaded, artLoaded, onDone]);

  // Lightweight 60 FPS background (stars, nebula, spatial rift, horizon silhouettes, Bastion deck)
  // + foreground VFX (beam energy wave, pulsing impact flare, <= 32 particles) — ZERO shadowBlur!
  useEffect(() => {
    const bgCanvas = bgCanvasRef.current;
    const vfxCanvas = vfxCanvasRef.current;
    if (!bgCanvas || !vfxCanvas) return;
    const bgCtx = bgCanvas.getContext('2d');
    const vfxCtx = vfxCanvas.getContext('2d');
    if (!bgCtx || !vfxCtx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = bgCanvas.clientWidth || 390;
    let h = bgCanvas.clientHeight || 844;

    const resize = () => {
      w = bgCanvas.clientWidth || 390;
      h = bgCanvas.clientHeight || 844;
      bgCanvas.width = Math.round(w * dpr);
      bgCanvas.height = Math.round(h * dpr);
      vfxCanvas.width = Math.round(w * dpr);
      vfxCanvas.height = Math.round(h * dpr);
    };
    resize();
    window.addEventListener('resize', resize);

    // 36 subtle stars in the upper 72% sky
    const stars: SplashStar[] = Array.from({ length: 36 }, (_, i) => ({
      x: ((i * 73 + 19) % 100) / 100,
      y: ((i * 41 + 7) % 68) / 100,
      r: i % 5 === 0 ? 1.55 : i % 2 === 0 ? 1.05 : 0.7,
      phase: i * 1.13,
      speed: 1.1 + (i % 4) * 0.55,
      tint: i % 6 === 0 ? '#BAE6FD' : i % 7 === 0 ? '#F5D0FE' : '#E2E8F0',
    }));

    // 30 atmospheric particles (18 drifting dust/embers + 12 impact sparks)
    const particles: SplashParticle[] = [];
    const spawnSpark = (p: SplashParticle, isCyan: boolean) => {
      const hitX = w * 0.684;
      const hitY = h * 0.421;
      const ang = Math.random() * Math.PI * 2;
      const spd = 28 + Math.random() * 68;
      p.kind = isCyan ? 'spark_cyan' : 'spark_crimson';
      p.x = hitX + (Math.random() - 0.5) * 10;
      p.y = hitY + (Math.random() - 0.5) * 10;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd + 12;
      p.size = 1.4 + Math.random() * 1.7;
      p.maxLife = 0.55 + Math.random() * 0.75;
      p.life = p.maxLife;
    };
    for (let i = 0; i < 30; i++) {
      if (i < 18) {
        particles.push({
          kind: 'dust',
          x: Math.random() * w,
          y: Math.random() * h * 0.85,
          vx: -6 + Math.random() * 14,
          vy: -10 - Math.random() * 14,
          size: 1.0 + Math.random() * 1.6,
          life: Math.random() * 4,
          maxLife: 4 + Math.random() * 3,
        });
      } else {
        const sp: SplashParticle = {
          kind: 'spark_cyan',
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          size: 1.8,
          life: 0,
          maxLife: 1,
        };
        spawnSpark(sp, i % 2 === 0);
        sp.life = Math.random() * sp.maxLife;
        particles.push(sp);
      }
    }

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      elapsed += dt;

      // ==================== LAYER 1: BACKGROUND CANVAS (Space, Rift, Horizon, Bastion Deck) ====================
      bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 1A. Deep space gradient (#050811 -> #070B14 -> #0B1224)
      const skyGrad = bgCtx.createLinearGradient(0, 0, 0, h);
      skyGrad.addColorStop(0, '#050811');
      skyGrad.addColorStop(0.52, '#070B14');
      skyGrad.addColorStop(0.76, '#0B1224');
      skyGrad.addColorStop(1, '#050811');
      bgCtx.fillStyle = skyGrad;
      bgCtx.fillRect(0, 0, w, h);

      // 1B. Soft cosmic nebula washes (layered radial gradients, zero shadowBlur)
      const nebLeft = bgCtx.createRadialGradient(w * 0.22, h * 0.34, 8, w * 0.22, h * 0.34, w * 0.65);
      nebLeft.addColorStop(0, 'rgba(34, 211, 238, 0.10)');
      nebLeft.addColorStop(0.55, 'rgba(30, 58, 138, 0.06)');
      nebLeft.addColorStop(1, 'rgba(5, 8, 17, 0)');
      bgCtx.fillStyle = nebLeft;
      bgCtx.fillRect(0, 0, w, h * 0.8);

      const nebRight = bgCtx.createRadialGradient(w * 0.78, h * 0.37, 10, w * 0.78, h * 0.37, w * 0.62);
      nebRight.addColorStop(0, 'rgba(190, 24, 93, 0.18)');
      nebRight.addColorStop(0.45, 'rgba(126, 34, 206, 0.10)');
      nebRight.addColorStop(1, 'rgba(5, 8, 17, 0)');
      bgCtx.fillStyle = nebRight;
      bgCtx.fillRect(0, 0, w, h * 0.8);

      // 1C. Twinkling stars
      for (const s of stars) {
        const a = 0.22 + 0.52 * (0.5 + 0.5 * Math.sin(elapsed * s.speed + s.phase));
        bgCtx.globalAlpha = a;
        bgCtx.fillStyle = s.tint;
        bgCtx.beginPath();
        bgCtx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
        bgCtx.fill();
      }
      bgCtx.globalAlpha = 1;

      // 1D. Organic jagged Spatial Rift tear behind the Boss (tapered razor ends, layered polygons, 0 shadowBlur)
      const riftPulse = 0.78 + 0.22 * Math.sin(elapsed * 2.4);
      const rx1 = w * 0.63;
      const ry1 = h * 0.56;
      const rx2 = w * 0.95;
      const ry2 = h * 0.17;
      const rdx = rx2 - rx1;
      const rdy = ry2 - ry1;
      const rLen = Math.hypot(rdx, rdy) || 1;
      const nx = -rdy / rLen;
      const ny = rdx / rLen;
      const spine: [number, number][] = [
        [rx1, ry1],
        [rx1 + rdx * 0.16 + nx * 8, ry1 + rdy * 0.16 + ny * 8],
        [rx1 + rdx * 0.34 - nx * 12, ry1 + rdy * 0.34 - ny * 12],
        [rx1 + rdx * 0.52 + nx * 14, ry1 + rdy * 0.52 + ny * 14],
        [rx1 + rdx * 0.70 - nx * 9, ry1 + rdy * 0.70 - ny * 9],
        [rx1 + rdx * 0.86 + nx * 6, ry1 + rdy * 0.86 + ny * 6],
        [rx2, ry2],
      ];
      const drawTaperedTear = (halfWidth: number, color: string, alpha: number) => {
        bgCtx.beginPath();
        bgCtx.moveTo(spine[0][0], spine[0][1]);
        for (let i = 1; i < spine.length - 1; i++) {
          const t = i / (spine.length - 1);
          const taper = Math.sin(t * Math.PI);
          bgCtx.lineTo(spine[i][0] + nx * halfWidth * taper, spine[i][1] + ny * halfWidth * taper);
        }
        bgCtx.lineTo(spine[spine.length - 1][0], spine[spine.length - 1][1]);
        for (let i = spine.length - 2; i >= 1; i--) {
          const t = i / (spine.length - 1);
          const taper = Math.sin(t * Math.PI);
          bgCtx.lineTo(spine[i][0] - nx * halfWidth * taper, spine[i][1] - ny * halfWidth * taper);
        }
        bgCtx.closePath();
        bgCtx.fillStyle = color;
        bgCtx.globalAlpha = alpha;
        bgCtx.fill();
      };
      bgCtx.save();
      drawTaperedTear(26, '#7E22CE', 0.16 * riftPulse);
      drawTaperedTear(13, '#E11D48', 0.34 * riftPulse);
      drawTaperedTear(4.2, '#FB7185', 0.62 * riftPulse);
      drawTaperedTear(1.6, '#FDF2F8', 0.90 * riftPulse);
      // Thin jagged branch micro-cracks radiating off the tear
      bgCtx.strokeStyle = '#FDA4AF';
      bgCtx.lineWidth = 1.1;
      bgCtx.globalAlpha = 0.45 * riftPulse;
      bgCtx.beginPath();
      bgCtx.moveTo(spine[2][0], spine[2][1]);
      bgCtx.lineTo(spine[2][0] - 22, spine[2][1] - 12);
      bgCtx.moveTo(spine[4][0], spine[4][1]);
      bgCtx.lineTo(spine[4][0] + 20, spine[4][1] + 14);
      bgCtx.stroke();
      bgCtx.restore();

      // 1E. Midground Horizon: Citadel towers, defensive pylons, orbital debris & distant interceptors (opacity 0.25-0.38)
      // Placed behind the Hero's knees (0.635) so BOTH boots stand solidly INSIDE the metallic deck surface
      const horizonY = h * 0.635;
      bgCtx.save();
      bgCtx.fillStyle = '#0F1B30';
      bgCtx.globalAlpha = 0.34;
      // Left Citadel spires
      bgCtx.beginPath();
      bgCtx.moveTo(0, horizonY);
      bgCtx.lineTo(w * 0.04, horizonY - 46);
      bgCtx.lineTo(w * 0.09, horizonY - 46);
      bgCtx.lineTo(w * 0.11, horizonY - 18);
      bgCtx.lineTo(w * 0.16, horizonY - 62);
      bgCtx.lineTo(w * 0.19, horizonY - 62);
      bgCtx.lineTo(w * 0.21, horizonY - 22);
      bgCtx.lineTo(w * 0.30, horizonY - 22);
      bgCtx.lineTo(w * 0.33, horizonY - 36);
      bgCtx.lineTo(w * 0.37, horizonY - 36);
      bgCtx.lineTo(w * 0.40, horizonY);
      bgCtx.closePath();
      bgCtx.fill();

      // Center-right broken orbital pylon silhouette
      bgCtx.globalAlpha = 0.28;
      bgCtx.beginPath();
      bgCtx.moveTo(w * 0.52, horizonY);
      bgCtx.lineTo(w * 0.56, horizonY - 28);
      bgCtx.lineTo(w * 0.62, horizonY - 19);
      bgCtx.lineTo(w * 0.66, horizonY);
      bgCtx.closePath();
      bgCtx.fill();

      // Tiny distant enemy interceptors + faint tracer streaks
      bgCtx.globalAlpha = 0.32;
      bgCtx.fillStyle = '#FB7185';
      const drift = (elapsed * 7) % 24;
      const shipCoords: [number, number][] = [
        [w * 0.44 - drift * 0.3, horizonY - 58],
        [w * 0.51 - drift * 0.45, horizonY - 44],
        [w * 0.34 + drift * 0.25, horizonY - 78],
      ];
      for (const [sx, sy] of shipCoords) {
        bgCtx.beginPath();
        bgCtx.moveTo(sx, sy);
        bgCtx.lineTo(sx - 5, sy + 2);
        bgCtx.lineTo(sx + 2, sy + 4);
        bgCtx.closePath();
        bgCtx.fill();
      }
      bgCtx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
      bgCtx.lineWidth = 1;
      bgCtx.beginPath();
      bgCtx.moveTo(w * 0.18, horizonY - 50);
      bgCtx.lineTo(w * 0.42, horizonY - 62);
      bgCtx.stroke();
      bgCtx.restore();

      // 1F. Perspective Metallic Outpost Deck / Cracked Bastion Plate under the Hero's feet
      bgCtx.save();
      const deckGrad = bgCtx.createLinearGradient(0, horizonY, 0, h);
      deckGrad.addColorStop(0, '#0D172A');
      deckGrad.addColorStop(0.28, '#0A1220');
      deckGrad.addColorStop(1, '#04070E');
      bgCtx.fillStyle = deckGrad;
      bgCtx.fillRect(0, horizonY, w, h - horizonY);

      // Perspective tech deck seams & bevel lines
      bgCtx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      bgCtx.lineWidth = 1;
      const vanishX = w * 0.48;
      const vanishY = horizonY - 22;
      for (let i = -3; i <= 4; i++) {
        bgCtx.beginPath();
        bgCtx.moveTo(vanishX + i * 24, horizonY);
        bgCtx.lineTo(vanishX + i * 115, h);
        bgCtx.stroke();
      }
      // Horizontal beveled armor plate seams
      for (const frac of [0.06, 0.18, 0.36, 0.60]) {
        const py = horizonY + (h - horizonY) * frac;
        bgCtx.strokeStyle = frac < 0.2 ? 'rgba(56, 189, 248, 0.14)' : 'rgba(148, 163, 184, 0.10)';
        bgCtx.beginPath();
        bgCtx.moveTo(0, py);
        bgCtx.lineTo(w, py);
        bgCtx.stroke();
      }

      // Colored deck reflections: cool cyan under Hero (left) + warm crimson from Boss (right)
      const cyanRef = bgCtx.createRadialGradient(w * 0.26, h * 0.77, 6, w * 0.26, h * 0.77, w * 0.42);
      cyanRef.addColorStop(0, 'rgba(34, 211, 238, 0.22)');
      cyanRef.addColorStop(0.55, 'rgba(14, 165, 233, 0.08)');
      cyanRef.addColorStop(1, 'rgba(6, 11, 20, 0)');
      bgCtx.fillStyle = cyanRef;
      bgCtx.fillRect(0, horizonY, w, h - horizonY);

      const crimsonRef = bgCtx.createRadialGradient(w * 0.78, h * 0.76, 6, w * 0.78, h * 0.76, w * 0.44);
      crimsonRef.addColorStop(0, 'rgba(244, 63, 94, 0.18)');
      crimsonRef.addColorStop(0.55, 'rgba(159, 18, 57, 0.07)');
      crimsonRef.addColorStop(1, 'rgba(6, 11, 20, 0)');
      bgCtx.fillStyle = crimsonRef;
      bgCtx.fillRect(0, horizonY, w, h - horizonY);

      // Soft horizon mist separating deck from deep space
      const mistGrad = bgCtx.createLinearGradient(0, horizonY - 26, 0, horizonY + 34);
      mistGrad.addColorStop(0, 'rgba(15, 23, 42, 0)');
      mistGrad.addColorStop(0.5, 'rgba(30, 58, 138, 0.22)');
      mistGrad.addColorStop(1, 'rgba(10, 18, 32, 0)');
      bgCtx.fillStyle = mistGrad;
      bgCtx.fillRect(0, horizonY - 26, w, 60);

      // Grounding contact shadows (soft layered ambient + dark core directly under BOTH boot soles)
      const drawBootShadow = (bx: number, by: number, rx: number, ry: number) => {
        const sg = bgCtx.createRadialGradient(bx, by, 2, bx, by, rx);
        sg.addColorStop(0, 'rgba(2, 5, 12, 0.88)');
        sg.addColorStop(0.55, 'rgba(2, 5, 12, 0.55)');
        sg.addColorStop(1, 'rgba(2, 5, 12, 0)');
        bgCtx.save();
        bgCtx.translate(bx, by);
        bgCtx.scale(1, ry / rx);
        bgCtx.fillStyle = sg;
        bgCtx.beginPath();
        bgCtx.arc(0, 0, rx, 0, Math.PI * 2);
        bgCtx.fill();
        bgCtx.restore();
      };
      // Compute actual object-contain * scale(0.90) bounding box of splash-screen.jpg
      // so boot shadows and beam align identically across 360x800, 390x844, 430x932
      const { nw, nh } = artDimsRef.current;
      const imgAspect = nw / Math.max(1, nh);
      const viewAspect = w / Math.max(1, h);
      let drawW = w;
      let drawH = h;
      if (viewAspect > imgAspect) {
        drawH = h * 0.9;
        drawW = drawH * imgAspect;
      } else {
        drawW = w * 0.9;
        drawH = drawW / imgAspect;
      }
      const boxX = (w - drawW) / 2;
      const boxY = (h - drawH) / 2;
      const ax = (u: number) => boxX + drawW * u;
      const ay = (v: number) => boxY + drawH * v;

      // Left boot (lower-left) & Right boot (mid-left) — both solidly planted on the deck
      drawBootShadow(ax(0.11), ay(0.755), drawW * 0.085, 8);
      drawBootShadow(ax(0.415), ay(0.735), drawW * 0.09, 8);
      // Soft ambient ground shadow spanning under the Hero's stance
      drawBootShadow(ax(0.26), ay(0.748), drawW * 0.2, 14);
      bgCtx.restore();

      // ==================== LAYER 2: LIVE VFX OVERLAY (Beam Pulse, Impact Flare, <= 30 Particles) ====================
      vfxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      vfxCtx.clearRect(0, 0, w, h);

      // 2A. Running energy wave along the beam from scaled Hero muzzle -> Boss hit
      const mx = ax(0.425);
      const my = ay(0.495);
      const hx = ax(0.705);
      const hy = ay(0.412);
      const waveT = (elapsed * 1.85) % 1;
      const wx = mx + (hx - mx) * waveT;
      const wy = my + (hy - my) * waveT;
      const beamAlpha = Math.sin(waveT * Math.PI);

      vfxCtx.save();
      vfxCtx.lineCap = 'round';
      // Subtle pulsing beam shimmer
      vfxCtx.strokeStyle = '#67E8F9';
      vfxCtx.globalAlpha = 0.14 + 0.10 * Math.sin(elapsed * 9);
      vfxCtx.lineWidth = 7;
      vfxCtx.beginPath();
      vfxCtx.moveTo(mx, my);
      vfxCtx.lineTo(hx, hy);
      vfxCtx.stroke();

      // Traveling energy surge packet along beam
      const segStart = Math.max(0, waveT - 0.12);
      const sx1 = mx + (hx - mx) * segStart;
      const sy1 = my + (hy - my) * segStart;
      vfxCtx.strokeStyle = '#FEF08A';
      vfxCtx.globalAlpha = 0.75 * beamAlpha;
      vfxCtx.lineWidth = 3.2;
      vfxCtx.beginPath();
      vfxCtx.moveTo(sx1, sy1);
      vfxCtx.lineTo(wx, wy);
      vfxCtx.stroke();

      vfxCtx.fillStyle = '#FFFFFF';
      vfxCtx.globalAlpha = 0.85 * beamAlpha;
      vfxCtx.beginPath();
      vfxCtx.arc(wx, wy, 3.2, 0, Math.PI * 2);
      vfxCtx.fill();

      // 2B. Pulsing impact flare on Boss armor (opacity 0.65 <-> 1.0 + gentle scale)
      const hitPulse = 0.65 + 0.35 * (0.5 + 0.5 * Math.sin(elapsed * 7.5));
      const hitScale = 0.92 + 0.16 * (0.5 + 0.5 * Math.sin(elapsed * 5.2));
      const flareGrad = vfxCtx.createRadialGradient(hx, hy, 2, hx, hy, 44 * hitScale);
      flareGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.82 * hitPulse).toFixed(2)})`);
      flareGrad.addColorStop(0.28, `rgba(103, 232, 249, ${(0.52 * hitPulse).toFixed(2)})`);
      flareGrad.addColorStop(0.62, `rgba(244, 63, 94, ${(0.26 * hitPulse).toFixed(2)})`);
      flareGrad.addColorStop(1, 'rgba(244, 63, 94, 0)');
      vfxCtx.fillStyle = flareGrad;
      vfxCtx.beginPath();
      vfxCtx.arc(hx, hy, 44 * hitScale, 0, Math.PI * 2);
      vfxCtx.fill();
      vfxCtx.restore();

      // 2C. Atmospheric dust & sparks (30 particles total)
      for (const p of particles) {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'dust') {
          if (p.life <= 0 || p.y < -8 || p.x < -8 || p.x > w + 8) {
            p.x = Math.random() * w;
            p.y = h * (0.55 + Math.random() * 0.35);
            p.life = p.maxLife;
          }
          const a = Math.sin((p.life / p.maxLife) * Math.PI) * 0.42;
          vfxCtx.globalAlpha = Math.max(0, a);
          vfxCtx.fillStyle = p.size > 2 ? '#FCA5A5' : '#BAE6FD';
          vfxCtx.beginPath();
          vfxCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          vfxCtx.fill();
        } else {
          if (p.life <= 0) {
            spawnSpark(p, p.kind === 'spark_cyan');
          }
          const a = Math.max(0, p.life / p.maxLife);
          vfxCtx.globalAlpha = a * 0.9;
          vfxCtx.fillStyle = p.kind === 'spark_cyan' ? '#67E8F9' : '#FB7185';
          vfxCtx.beginPath();
          vfxCtx.arc(p.x, p.y, p.size * (0.5 + a * 0.5), 0, Math.PI * 2);
          vfxCtx.fill();
        }
      }
      vfxCtx.globalAlpha = 1;

      rafId = window.requestAnimationFrame(drawFrame);
    };

    // Draw frame 0 immediately so there is never a black frame on cold start
    drawFrame(performance.now());
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const handleSkip = () => {
    if (fading) return;
    setProgress(100);
    setFading(true);
    window.setTimeout(() => onDone(), 320);
  };

  return (
    <div
      onClick={handleSkip}
      role="status"
      aria-label="Загрузка «Рубеж: Хроники Разлома»"
      className={`fixed inset-0 z-[120] mx-auto flex w-full max-w-[430px] flex-col items-center justify-between overflow-hidden bg-[#050811] transition-opacity duration-350 ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
      style={{
        backgroundImage:
          'radial-gradient(circle at 28% 58%, rgba(34,211,238,0.16) 0%, transparent 45%), radial-gradient(circle at 72% 40%, rgba(244,63,94,0.16) 0%, transparent 45%), linear-gradient(180deg, #050811 0%, #070B14 55%, #0B1224 100%)',
      }}
    >
      {/* Animated Camera-Breathing Scene Wrapper (top logo & bottom bar stay rock-steady) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="animate-splash-camera relative h-full w-full">
          {/* Layer 1: Deep space, Spatial Rift, Horizon Citadel & Perspective Bastion Deck */}
          <canvas
            ref={bgCanvasRef}
            className="absolute inset-0 h-full w-full"
          />

          {/* Layer 2: Preserved Key Art (Hero + Cyan Beam + Boss) — object-contain & slightly scaled so all body parts fit cleanly */}
          <img
            src={`${import.meta.env.BASE_URL}splash-screen.jpg`}
            alt="Рубеж: Хроники Разлома"
            decoding="sync"
            onLoad={(e) => {
              const img = e.currentTarget;
              if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                artDimsRef.current = { nw: img.naturalWidth, nh: img.naturalHeight };
              }
              setArtLoaded(true);
            }}
            className={`absolute inset-0 h-full w-full scale-[0.90] object-contain object-center select-none mix-blend-lighten transition-opacity duration-300 ${
              artLoaded ? 'opacity-100' : 'opacity-0'
            }`}
          />

          {/* Layer 3: Live Beam Wave, Pulsing Impact Flare & Atmospheric Dust/Sparks */}
          <canvas
            ref={vfxCanvasRef}
            className="absolute inset-0 h-full w-full"
          />
        </div>
      </div>

      {/* Top 22% Vignette for crystal-clear Title */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[23%] bg-gradient-to-b from-[#050811] via-[#050811]/75 to-transparent" />
      {/* Bottom 24% Vignette for Progress Bar & Tactical Tip */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[25%] bg-gradient-to-t from-[#050811] via-[#050811]/85 to-transparent" />

      {/* Top: Brand Title (РУБЕЖ flanked by cyan left & crimson right accent lines) */}
      <div className="relative z-10 flex w-full max-w-full flex-col items-center overflow-x-hidden px-4 pt-[max(44px,calc(env(safe-area-inset-top)+28px))] text-center">
        <div className="flex max-w-full items-center justify-center gap-2.5">
          <span className="h-[2px] w-7 shrink-0 rounded-full bg-gradient-to-r from-transparent via-cyan-400/80 to-cyan-300" />
          <h1 className="font-display text-[24px] font-bold tracking-[0.16em] text-slate-50 drop-shadow-[0_4px_20px_rgba(34,211,238,0.3)]">
            РУБЕЖ
          </h1>
          <span className="h-[2px] w-7 shrink-0 rounded-full bg-gradient-to-l from-transparent via-rose-500/80 to-rose-400" />
        </div>
        <div className="mt-1 text-micro font-semibold tracking-[0.14em] text-cyan-200/80 uppercase">
          Хроники Разлома
        </div>
      </div>

      {/* Bottom: Progress Bar, Status, Version & Random Russian Tactical Tip */}
      <div className="relative z-10 w-full px-7 pb-[max(26px,calc(env(safe-area-inset-bottom)+18px))]">
        <div className="mb-1.5 flex items-center justify-between text-[11px]">
          <span className="truncate font-medium text-slate-200">{statusText}</span>
          <span className="shrink-0 font-mono-num font-bold text-cyan-300 tabular-nums">
            {progress}%
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full border border-white/10 bg-slate-900/90">
          <div
            className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-sky-300 to-amber-300 transition-[width] duration-400 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
        <p className="mt-2.5 text-center text-[11px] leading-snug text-slate-300/90">
          {tacticalTip}
        </p>
        <div className="mt-1.5 text-center font-mono-num text-[11px] tracking-wider text-slate-400 uppercase">
          v{APP_VERSION} · Нажмите, чтобы пропустить
        </div>
      </div>
    </div>
  );
};
