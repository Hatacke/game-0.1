import React, { useRef, useState } from 'react';
import { Wrench } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';

interface AdminFloatingButtonProps {
  onClick?: () => void;
  onOpen?: () => void;
  label?: string;
  compact?: boolean;
  initialTop?: number;
  initialRight?: number;
}

const POS_STORAGE_KEY = 'rubezh_admin_fab_pos_v1';

/**
 * Компактная полупрозрачная перетаскиваемая кнопка «🛠 АДМИН» (или «🛠» в бою).
 * Не мешает джойстику и кнопкам управления; различает перетаскивание и тап.
 */
export const AdminFloatingButton: React.FC<AdminFloatingButtonProps> = ({
  onClick,
  onOpen,
  label = 'АДМИН',
  compact = false,
  initialTop = 64,
  initialRight = 10,
}) => {
  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(POS_STORAGE_KEY) : null;
      if (raw) {
        const parsed = JSON.parse(raw) as { x?: number; y?: number };
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          const vw = typeof window !== 'undefined' ? window.innerWidth : 390;
          const vh = typeof window !== 'undefined' ? window.innerHeight : 780;
          return {
            x: Math.max(8, Math.min(vw - 88, parsed.x)),
            y: Math.max(8, Math.min(vh - 54, parsed.y)),
          };
        }
      }
    } catch {
      // ignore
    }
    const vw = typeof window !== 'undefined' ? window.innerWidth : 390;
    return { x: Math.max(8, vw - (compact ? 48 : 96) - initialRight), y: initialTop };
  });

  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: pos.x,
      originY: pos.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.moved && Math.hypot(dx, dy) > 6) {
      d.moved = true;
    }
    if (d.moved) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const btnW = compact ? 42 : 92;
      const btnH = 34;
      const nx = Math.max(6, Math.min(vw - btnW - 6, d.originX + dx));
      const ny = Math.max(6, Math.min(vh - btnH - 6, d.originY + dy));
      setPos({ x: nx, y: ny });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const wasMoved = d.moved;
    dragRef.current = null;
    if (wasMoved) {
      try {
        localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(pos));
      } catch {
        // ignore
      }
    } else {
      soundEngine.uiClick();
      (onClick || onOpen)?.();
    }
  };

  return (
    <button
      type="button"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        dragRef.current = null;
      }}
      style={{
        left: `${pos.x}px`,
        top: `${pos.y}px`,
        touchAction: 'none',
      }}
      aria-label="Открыть панель Админа"
      className={`fixed z-[75] flex select-none items-center justify-center gap-1 rounded-full border border-fuchsia-400/70 bg-fuchsia-950/75 font-mono-num text-[11px] font-extrabold text-fuchsia-100 shadow-[0_4px_16px_rgba(192,38,211,0.38)] backdrop-blur-md transition-colors hover:bg-fuchsia-900/85 active:scale-95 ${
        compact ? 'h-9 w-9 p-0' : 'h-8 px-2.5'
      }`}
    >
      <Wrench className="h-3.5 w-3.5 shrink-0 text-fuchsia-300" />
      {!compact && <span className="tracking-wide">{label}</span>}
    </button>
  );
};
