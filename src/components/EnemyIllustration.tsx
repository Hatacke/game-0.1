import React, { useEffect, useRef } from 'react';
import { drawEnemyModel, isBossType } from '../engine/enemyRenderer';
import { EnemyType } from '../types/game';

interface EnemyIllustrationProps {
  type: EnemyType;
  locked?: boolean;
  size?: number;
}

function getPreviewScale(type: EnemyType): number {
  if (isBossType(type)) return 0.56;
  switch (type) {
    case 'scout':
      return 1.1;
    case 'juggernaut':
    case 'carrier':
    case 'breaker':
    case 'commander':
    case 'incubator':
    case 'brood_queen':
    case 'nexus_guard':
    case 'cosmic_juggernaut':
      return 0.92;
    case 'shieldbearer':
    case 'rammer':
    case 'entropy_sentinel':
      return 0.96;
    default:
      return 1.02;
  }
}

export const EnemyIllustration: React.FC<EnemyIllustrationProps> = ({
  type,
  locked = false,
  size = 56,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);

    ctx.save();
    ctx.scale((size * dpr) / 64, (size * dpr) / 64);

    // Frame background
    ctx.clearRect(0, 0, 64, 64);
    ctx.fillStyle = '#0B1120';
    ctx.beginPath();
    ctx.roundRect(1, 1, 62, 62, 10);
    ctx.fill();

    // Subtle tactical radar crosshair lines behind the model
    ctx.strokeStyle = locked ? 'rgba(148,163,184,0.05)' : 'rgba(148,163,184,0.08)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(32, 6);
    ctx.lineTo(32, 58);
    ctx.moveTo(6, 32);
    ctx.lineTo(58, 32);
    ctx.stroke();

    // Frame border
    ctx.strokeStyle = locked ? 'rgba(148,163,184,0.12)' : 'rgba(148,163,184,0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(1, 1, 62, 62, 10);
    ctx.stroke();

    // Draw the exact 1-to-1 combat model centered in the tile
    ctx.save();
    ctx.translate(32, type === 'scout' ? 34 : 32);
    const modelScale = getPreviewScale(type);
    ctx.scale(modelScale, modelScale);

    drawEnemyModel(ctx, {
      type,
      time: 0.75,
      locked,
      isPreview: true,
      bossPhase: 1,
      sniperAimProgress: 0.55,
      carrierCharge: 0.3,
    });
    ctx.restore();

    ctx.restore();
  }, [type, locked, size]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className="shrink-0 block rounded-[10px]"
      aria-hidden="true"
    />
  );
};
