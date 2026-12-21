import React, { useEffect, useRef, useState } from 'react';
import { CursorSettings } from '../types/news';

interface TvCursorProps {
  settings: CursorSettings;
  theme: 'dark' | 'white-contrast';
}

const SIZE_PX_MAP: Record<CursorSettings['size'], number> = {
  small: 22,
  medium: 32,
  large: 46,
};

function isInteractiveElement(el: Element | null): boolean {
  if (!el) return false;
  return Boolean(
    el.closest('button, a, input, textarea, select, [role="button"], [role="switch"], article')
  );
}

export const TvCursor: React.FC<TvCursorProps> = ({ settings, theme }) => {
  const cursorElRef = useRef<HTMLDivElement | null>(null);
  const posRef = useRef<{ x: number; y: number }>({
    x: typeof window !== 'undefined' ? window.innerWidth / 2 : 300,
    y: typeof window !== 'undefined' ? window.innerHeight / 2 : 200,
  });
  const lastRawRef = useRef<{ x: number; y: number } | null>(null);
  const hoveredElRef = useRef<Element | null>(null);
  const isDispatchingRef = useRef<boolean>(false);

  const [isVisible, setIsVisible] = useState<boolean>(false);
  const [isHovering, setIsHovering] = useState<boolean>(false);
  const [isPressed, setIsPressed] = useState<boolean>(false);
  const [rippleKey, setRippleKey] = useState<number>(0);

  const speedRef = useRef<number>(settings.speed);
  speedRef.current = settings.speed;

  // Toggle CSS class on <html> to hide native OS cursor while enabled and visible
  useEffect(() => {
    const active = settings.enabled && isVisible;
    document.documentElement.classList.toggle('custom-tv-cursor-active', active);
    return () => {
      document.documentElement.classList.remove('custom-tv-cursor-active');
    };
  }, [settings.enabled, isVisible]);

  // Reset tracking when disabled or speed changes
  useEffect(() => {
    lastRawRef.current = null;
    if (!settings.enabled) {
      setIsVisible(false);
      setIsHovering(false);
      setIsPressed(false);
    }
  }, [settings.enabled, settings.speed]);

  useEffect(() => {
    if (!settings.enabled) return;

    const applyTransform = (x: number, y: number) => {
      const el = cursorElRef.current;
      if (el) {
        el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      }
    };

    const updateHoverState = (x: number, y: number) => {
      const topEl = document.elementFromPoint(x, y);
      if (topEl !== hoveredElRef.current) {
        hoveredElRef.current = topEl;
        setIsHovering(isInteractiveElement(topEl));
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        setIsVisible(false);
        return;
      }

      const speed = Math.min(Math.max(speedRef.current, 0.5), 2.5);
      const maxX = Math.max(8, window.innerWidth - 6);
      const maxY = Math.max(8, window.innerHeight - 6);

      const draggingSlider =
        e.buttons !== 0 &&
        document.activeElement instanceof HTMLInputElement &&
        document.activeElement.type === 'range';

      if (!lastRawRef.current || Math.abs(speed - 1.0) < 0.02 || draggingSlider) {
        posRef.current.x = e.clientX;
        posRef.current.y = e.clientY;
      } else {
        const dx = typeof e.movementX === 'number' && Math.abs(e.movementX) < 300
          ? e.movementX
          : e.clientX - lastRawRef.current.x;
        const dy = typeof e.movementY === 'number' && Math.abs(e.movementY) < 300
          ? e.movementY
          : e.clientY - lastRawRef.current.y;

        // If OS cursor jumped far after re-entering viewport, resync smoothly
        if (Math.abs(dx) > 220 || Math.abs(dy) > 220) {
          posRef.current.x = e.clientX;
          posRef.current.y = e.clientY;
        } else {
          posRef.current.x = Math.min(Math.max(posRef.current.x + dx * speed, 4), maxX);
          posRef.current.y = Math.min(Math.max(posRef.current.y + dy * speed, 4), maxY);
        }
      }

      lastRawRef.current = { x: e.clientX, y: e.clientY };
      setIsVisible(true);
      applyTransform(posRef.current.x, posRef.current.y);
      updateHoverState(posRef.current.x, posRef.current.y);
    };

    const handlePointerEnter = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      posRef.current.x = e.clientX;
      posRef.current.y = e.clientY;
      lastRawRef.current = { x: e.clientX, y: e.clientY };
      setIsVisible(true);
      applyTransform(posRef.current.x, posRef.current.y);
    };

    const handleMouseLeave = (e: MouseEvent) => {
      if (!e.relatedTarget) {
        setIsVisible(false);
        lastRawRef.current = null;
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      setIsPressed(true);
      setRippleKey((k) => k + 1);
    };

    const handlePointerUp = () => {
      setIsPressed(false);
    };

    const handleWindowBlur = () => {
      setIsPressed(false);
      setIsVisible(false);
      lastRawRef.current = null;
    };

    // When speed != 1.0, redirect trusted mouse clicks to the element under the visible TV cursor
    const handleClickCapture = (e: MouseEvent) => {
      if (isDispatchingRef.current || !e.isTrusted) return;
      const speed = speedRef.current;
      if (Math.abs(speed - 1.0) < 0.02) return;

      const target = document.elementFromPoint(posRef.current.x, posRef.current.y) as HTMLElement | null;
      if (!target) return;

      // Keep if OS click already landed directly on the intended element
      if (e.target === target || target.contains(e.target as Node)) return;

      e.preventDefault();
      e.stopPropagation();

      isDispatchingRef.current = true;
      try {
        if (
          target instanceof HTMLInputElement ||
          target instanceof HTMLTextAreaElement ||
          target instanceof HTMLSelectElement
        ) {
          target.focus();
        }
        target.click();
      } finally {
        isDispatchingRef.current = false;
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('pointerenter', handlePointerEnter, { passive: true });
    document.addEventListener('mouseleave', handleMouseLeave, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('pointerup', handlePointerUp, { passive: true });
    window.addEventListener('pointercancel', handlePointerUp, { passive: true });
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('click', handleClickCapture, true);

    applyTransform(posRef.current.x, posRef.current.y);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('pointerenter', handlePointerEnter);
      document.removeEventListener('mouseleave', handleMouseLeave);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('click', handleClickCapture, true);
    };
  }, [settings.enabled]);

  if (!settings.enabled || !isVisible) return null;

  const px = SIZE_PX_MAP[settings.size] || 32;
  const isLightTheme = theme === 'white-contrast';
  const fill = isHovering ? '#f59e0b' : isLightTheme ? '#09090b' : '#ffffff';
  const stroke = isLightTheme ? '#ffffff' : '#09090b';

  return (
    <div
      ref={cursorElRef}
      aria-hidden="true"
      className="fixed top-0 left-0 z-[9999] pointer-events-none select-none will-change-transform"
      style={{
        transform: `translate3d(${posRef.current.x}px, ${posRef.current.y}px, 0)`,
      }}
    >
      {/* Subtle Amber Halo on Interactive Hover */}
      {isHovering && (
        <span
          className="absolute rounded-full border-2 border-amber-400/80 bg-amber-400/15"
          style={{
            width: px * 0.9,
            height: px * 0.9,
            left: -px * 0.35,
            top: -px * 0.35,
          }}
        />
      )}

      {/* Click Pulse Ring */}
      {rippleKey > 0 && isPressed && (
        <span
          key={rippleKey}
          className="absolute rounded-full border-2 border-amber-400 bg-amber-400/25 animate-ping"
          style={{
            width: px * 0.85,
            height: px * 0.85,
            left: -px * 0.32,
            top: -px * 0.32,
          }}
        />
      )}

      {/* Crisp High-Contrast TV Arrow Pointer */}
      <svg
        width={px}
        height={px}
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="drop-shadow-[0_2px_6px_rgba(0,0,0,0.55)] transition-transform duration-75"
        style={{
          marginLeft: -2,
          marginTop: -2,
          transform: isPressed ? 'scale(0.88)' : 'scale(1)',
        }}
      >
        <path
          d="M4 3L23 13.5L14.2 15.6L10.8 24L4 3Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};
