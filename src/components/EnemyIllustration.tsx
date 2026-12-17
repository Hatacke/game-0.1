import React, { useEffect, useRef } from 'react';
import { isBossType } from '../engine/enemyRenderer';
import { renderBossFlagshipPreview } from '../render/bossRenderer';
import { renderEnemyShipPreviewCanvas } from '../render/enemyShipsRenderer';
import { EnemyType } from '../types/game';

interface EnemyIllustrationProps {
  type: EnemyType;
  locked?: boolean;
  elite?: boolean;
  size?: number;
}

export const EnemyIllustration: React.FC<EnemyIllustrationProps> = ({
  type,
  locked = false,
  elite = false,
  size = 56,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (!isBossType(type)) {
      renderEnemyShipPreviewCanvas(canvas, type, size, {
        locked,
        elite,
        time: 0.85,
      });
      return;
    }

    renderBossFlagshipPreview(canvas, type, size, {
      locked,
      time: 0.85,
    });
  }, [type, locked, elite, size]);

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
