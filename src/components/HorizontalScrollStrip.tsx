import React, { useCallback, useEffect, useRef, useState } from 'react';

interface HorizontalScrollStripProps {
  children: React.ReactNode;
  className?: string;
  fadeEdges?: boolean;
}

/**
 * Native-feeling horizontal scroll container with:
 * - hidden browser scrollbars (.scrollbar-none)
 * - vertical mouse-wheel to horizontal scroll translation on desktop
 * - click-and-drag horizontal panning on desktop (without firing accidental clicks)
 * - dynamic soft edge fade mask indicating more content to scroll
 */
export const HorizontalScrollStrip: React.FC<HorizontalScrollStripProps> = ({
  children,
  className = '',
  fadeEdges = true,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    isDown: boolean;
    startX: number;
    startScrollLeft: number;
    didDrag: boolean;
  }>({
    isDown: false,
    startX: 0,
    startScrollLeft: 0,
    didDrag: false,
  });

  const [isDragging, setIsDragging] = useState(false);
  const [scrollState, setScrollState] = useState<{
    canLeft: boolean;
    canRight: boolean;
  }>({
    canLeft: false,
    canRight: false,
  });

  const updateScrollState = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    const canLeft = el.scrollLeft > 4;
    const canRight = maxScroll > 4 && el.scrollLeft < maxScroll - 4;
    setScrollState((prev) =>
      prev.canLeft === canLeft && prev.canRight === canRight ? prev : { canLeft, canRight }
    );
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    updateScrollState();

    const handleWheel = (e: WheelEvent) => {
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll <= 1) return;

      // Translate vertical wheel scroll into smooth horizontal movement when hovering the strip
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        const nextLeft = el.scrollLeft + e.deltaY;
        const movingRight = e.deltaY > 0 && el.scrollLeft < maxScroll - 1;
        const movingLeft = e.deltaY < 0 && el.scrollLeft > 1;
        if (movingRight || movingLeft) {
          e.preventDefault();
          el.scrollLeft = Math.max(0, Math.min(maxScroll, nextLeft));
        }
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    el.addEventListener('scroll', updateScrollState, { passive: true });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        updateScrollState();
      });
      resizeObserver.observe(el);
    }

    const rafId = window.requestAnimationFrame(updateScrollState);

    return () => {
      window.cancelAnimationFrame(rafId);
      el.removeEventListener('wheel', handleWheel);
      el.removeEventListener('scroll', updateScrollState);
      if (resizeObserver) resizeObserver.disconnect();
    };
  }, [updateScrollState, children]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const state = dragStateRef.current;
      const el = containerRef.current;
      if (!state.isDown || !el) return;

      const deltaX = e.clientX - state.startX;
      if (Math.abs(deltaX) > 5) {
        state.didDrag = true;
      }
      if (state.didDrag) {
        el.scrollLeft = state.startScrollLeft - deltaX;
      }
    };

    const handleMouseUp = () => {
      if (!dragStateRef.current.isDown) return;
      dragStateRef.current.isDown = false;
      setIsDragging(false);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const el = containerRef.current;
    if (!el || el.scrollWidth <= el.clientWidth + 1) return;

    dragStateRef.current = {
      isDown: true,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      didDrag: false,
    };
    setIsDragging(true);
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragStateRef.current.didDrag) {
      e.preventDefault();
      e.stopPropagation();
      dragStateRef.current.didDrag = false;
    }
  };

  const isScrollable = scrollState.canLeft || scrollState.canRight;
  const fadeClass = !fadeEdges
    ? ''
    : scrollState.canLeft && scrollState.canRight
      ? 'scroll-fade-x'
      : scrollState.canRight
        ? 'scroll-fade-r'
        : scrollState.canLeft
          ? 'scroll-fade-l'
          : '';

  const cursorClass = isScrollable ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : '';

  return (
    <div
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onClickCapture={handleClickCapture}
      className={`overflow-x-auto scrollbar-none ${fadeClass} ${cursorClass} ${className}`.trim()}
    >
      {children}
    </div>
  );
};
