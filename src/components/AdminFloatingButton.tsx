import React, { useEffect, useRef, useState } from 'react';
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

function clampFabPos(x: number, y: number, compact: boolean, minTop = 60): { x: number; y: number } {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 390;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 780;
  const isCompact = compact || vw <= 430;
  const btnW = isCompact ? 40 : 72;
  const btnH = isCompact ? 40 : 40;
  const minY = Math.max(60, minTop);
  const maxY = Math.max(minY, vh - btnH - 66);
  return {
    x: Math.max(6, Math.min(Math.max(6, vw - btnW - 6), x)),
    y: Math.max(minY, Math.min(maxY, y)),
  };
}

/**
 * Компактная полупрозрачная перетаскиваемая кнопка «АДМИН» (или иконка в бою / на узких экранах).
 * Не мешает джойстику и кнопкам управления; различает перетаскивание и тап.
 * Автоматически прижимается к границам экрана при изменении размера окна.
 */
export const AdminFloatingButton: React.FC<AdminFloatingButtonProps> = ({
  onClick,
  onOpen,
  label = 'АДМИН',
  compact = false,
  initialTop,
  initialRight = 6,
}) => {
  const [isNarrow, setIsNarrow] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 430 : true
  );
  const effectiveCompact = compact || isNarrow;

  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 390;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 780;
    const isComp = compact || vw <= 430;
    const defaultTop = initialTop ?? Math.max(60, vh - 166);
    const defaultX = vw - (isComp ? 40 : 72) - initialRight;
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(POS_STORAGE_KEY) : null;
      if (raw) {
        const parsed = JSON.parse(raw) as { x?: number; y?: number };
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          return clampFabPos(parsed.x, parsed.y, compact, initialTop ?? 60);
        }
      }
    } catch {
      // ignore
    }
    return clampFabPos(defaultX, defaultTop, compact, initialTop ?? 60);
  });

  useEffect(() => {
    const handleResize = () => {
      setIsNarrow(window.innerWidth <= 430);
      setPos((prev) => clampFabPos(prev.x, prev.y, compact, initialTop ?? 60));
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, [compact]);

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
      setPos(clampFabPos(d.originX + dx, d.originY + dy, compact));
    }
  };

  const handledByPointerRef = React.useRef(false);

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const wasMoved = d.moved;
    dragRef.current = null;
    if (wasMoved) {
      handledByPointerRef.current = true;
      try {
        localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(pos));
      } catch {
        // ignore
      }
    } else {
      handledByPointerRef.current = true;
      soundEngine.uiClick();
      (onClick || onOpen)?.();
    }
  };

  return (
    <button
      type="button"
      onClick={() => {
        if (handledByPointerRef.current) {
          handledByPointerRef.current = false;
          return;
        }
        soundEngine.uiClick();
        (onClick || onOpen)?.();
      }}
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
      className={`fixed z-[35] flex select-none items-center justify-center gap-1 rounded-full border border-fuchsia-400/70 bg-fuchsia-950/92 font-mono-num text-[11px] font-extrabold text-fuchsia-100 shadow-[0_4px_14px_rgba(192,38,211,0.35)] transition-colors hover:bg-fuchsia-900/95 active:scale-95 ${
        effectiveCompact ? 'h-10 w-10 p-0' : 'h-10 px-2.5'
      }`}
    >
      <Wrench className="h-3.5 w-3.5 shrink-0 text-fuchsia-300" />
      {!effectiveCompact && <span className="tracking-wide">{label}</span>}
    </button>
  );
};
