/**
 * Предзапечённые offscreen-спрайты для тяжёлых визуальных эффектов (сингулярности, воронки).
 * Генерируются 1 раз при инициализации и в игровом цикле рисуются через ctx.drawImage()
 * без ctx.shadowBlur и без аллокаций градиентов в каждом кадре (стабильные 60 FPS на Android).
 */

let cachedSingularitySprite: HTMLCanvasElement | null = null;
let cachedGravityWellSprite: HTMLCanvasElement | null = null;

function createOffscreenCanvas(size: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return c;
}

/**
 * Создаёт (1 раз) и возвращает предзапечённый 192×192 спрайт мини-сингулярности
 * «Квантового Опустошителя» и гравитационной воронки (строго без shadowBlur).
 */
export function getSingularityVortexSprite(): HTMLCanvasElement | null {
  if (cachedSingularitySprite) return cachedSingularitySprite;

  const size = 192;
  const canvas = createOffscreenCanvas(size);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.save();
  ctx.scale(2, 2);
  const cx = 48;
  const cy = 48;

  // 1. Мягкие концентрические полупрозрачные ореолы (замена radialGradient и shadowBlur)
  const haloLayers: Array<{ r: number; color: string; alpha: number }> = [
    { r: 45, color: '#6D28D9', alpha: 0.14 },
    { r: 36, color: '#7C3AED', alpha: 0.22 },
    { r: 27, color: '#A855F7', alpha: 0.28 },
    { r: 18, color: '#C084FC', alpha: 0.36 },
  ];
  for (const layer of haloLayers) {
    ctx.globalAlpha = layer.alpha;
    ctx.fillStyle = layer.color;
    ctx.beginPath();
    ctx.arc(cx, cy, layer.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Внешнее аккреционное кольцо
  ctx.globalAlpha = 0.52;
  ctx.strokeStyle = '#A855F7';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(cx, cy, 40, 0, Math.PI * 2);
  ctx.stroke();

  // 3. Три закрученных спиральных рукава аккреции
  ctx.lineCap = 'round';
  for (let arm = 0; arm < 3; arm++) {
    const baseAngle = (arm * Math.PI * 2) / 3;

    // Внешний фиолетовый рукав
    ctx.globalAlpha = 0.72;
    ctx.strokeStyle = '#C084FC';
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.arc(cx, cy, 31, baseAngle, baseAngle + 1.38);
    ctx.stroke();

    // Внутренний яркий лавандовый рукав
    ctx.globalAlpha = 0.88;
    ctx.strokeStyle = '#F5D0FE';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, 21, baseAngle + 0.55, baseAngle + 1.75);
    ctx.stroke();
  }

  // 4. Яркий горизонт событий и тёмное ядро сингулярности
  ctx.globalAlpha = 0.96;
  ctx.fillStyle = '#070214';
  ctx.beginPath();
  ctx.arc(cx, cy, 12.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#E9D5FF';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(cx, cy, 12.5, 0, Math.PI * 2);
  ctx.stroke();

  // Внутренний отблеск горизонта событий
  ctx.globalAlpha = 0.75;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, 14.5, -0.6, 0.95);
  ctx.stroke();

  ctx.globalAlpha = 1;
  ctx.restore();
  cachedSingularitySprite = canvas;
  return cachedSingularitySprite;
}

/**
 * Предзапечённый 96×96 спрайт розово-пурпурной грави-воронки для навыка «Грави-колодец».
 */
export function getGravityWellSprite(): HTMLCanvasElement | null {
  if (cachedGravityWellSprite) return cachedGravityWellSprite;

  const size = 96;
  const canvas = createOffscreenCanvas(size);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cx = size / 2;
  const cy = size / 2;

  const layers: Array<{ r: number; color: string; alpha: number }> = [
    { r: 44, color: '#DB2777', alpha: 0.16 },
    { r: 32, color: '#EC4899', alpha: 0.28 },
    { r: 19, color: '#F472B6', alpha: 0.42 },
  ];
  for (const layer of layers) {
    ctx.globalAlpha = layer.alpha;
    ctx.fillStyle = layer.color;
    ctx.beginPath();
    ctx.arc(cx, cy, layer.r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.lineCap = 'round';
  for (let arm = 0; arm < 2; arm++) {
    const base = arm * Math.PI;
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = '#F472B6';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(cx, cy, 34, base, base + 1.5);
    ctx.stroke();

    ctx.globalAlpha = 0.92;
    ctx.strokeStyle = '#FCE7F3';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(cx, cy, 20, base + 0.7, base + 2.0);
    ctx.stroke();
  }

  ctx.globalAlpha = 0.94;
  ctx.fillStyle = '#1E0414';
  ctx.beginPath();
  ctx.arc(cx, cy, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FBCFE8';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.globalAlpha = 1;
  cachedGravityWellSprite = canvas;
  return cachedGravityWellSprite;
}
