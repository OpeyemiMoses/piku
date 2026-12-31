import React, { useEffect, useRef, useState } from 'react';

export interface JoystickVector {
  x: number; // -1 (left) .. +1 (right)
  y: number; // -1 (up)   .. +1 (down)
}

interface VirtualJoystickProps {
  size?: number;
  knobSize?: number;
  rotatedLandscape?: boolean;
  className?: string;
  ariaLabel?: string;
  onChange: (vec: JoystickVector) => void;
}

export const VirtualJoystick: React.FC<VirtualJoystickProps> = ({
  size = 112,
  knobSize = 46,
  rotatedLandscape = false,
  className = '',
  ariaLabel = 'Analog joystick controller',
  onChange,
}) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  const maxRadius = (size - knobSize) * 0.46;

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    let dx = clientX - cx;
    let dy = clientY - cy;

    // When mobile portrait fallback rotates the stage 90deg clockwise, map screen deltas cleanly into local rotated axes
    if (rotatedLandscape) {
      const rdx = dy;
      const rdy = -dx;
      dx = rdx;
      dy = rdy;
    }

    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxRadius);
    const ang = Math.atan2(dy, dx);
    const kx = dist > 1e-3 ? Math.cos(ang) * clamped : 0;
    const ky = dist > 1e-3 ? Math.sin(ang) * clamped : 0;

    setKnob({ x: kx, y: ky });
    const nx = maxRadius > 0 ? kx / maxRadius : 0;
    const ny = maxRadius > 0 ? ky / maxRadius : 0;
    // Tiny deadzone (0.08) so resting touches never jitter
    const mag = Math.hypot(nx, ny);
    if (mag < 0.08) {
      onChange({ x: 0, y: 0 });
    } else {
      onChange({ x: nx, y: ny });
    }
  };

  const resetStick = () => {
    pointerIdRef.current = null;
    setActive(false);
    setKnob({ x: 0, y: 0 });
    onChange({ x: 0, y: 0 });
  };

  return (
    <div
      ref={baseRef}
      role="slider"
      aria-label={ariaLabel}
      aria-valuemin={-1}
      aria-valuemax={1}
      aria-valuenow={Math.round(knob.x * 100) / 100}
      className={`virtual-joystick ${active ? 'active' : ''} ${className}`.trim()}
      style={{ width: size, height: size }}
      onPointerDown={(e) => {
        e.stopPropagation();
        pointerIdRef.current = e.pointerId;
        setActive(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        resetStick();
      }}
      onPointerCancel={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        resetStick();
      }}
    >
      <span className="vj-tick n" aria-hidden="true" />
      <span className="vj-tick s" aria-hidden="true" />
      <span className="vj-tick w" aria-hidden="true" />
      <span className="vj-tick e" aria-hidden="true" />
      <div
        className="vj-knob"
        style={{
          width: knobSize,
          height: knobSize,
          transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
        }}
      />
    </div>
  );
};

interface FloatingTouchJoystickProps {
  containerRef: React.RefObject<HTMLElement | null>;
  size?: number;
  knobSize?: number;
  rotatedLandscape?: boolean;
  enabled?: boolean;
  onChange: (vec: JoystickVector) => void;
}

/**
 * Mobile dynamic free-floating analog joystick:
 * Active ONLY on the left half of the 3D viewport (right half stays completely free
 * for 3D camera orbit & angle rotation). Hidden at rest, materializes right under
 * the user's thumb wherever they drag on the left half, steers smoothly in 360deg,
 * and disappears on release. Quick taps (< 9px) and 2-finger pinch-zoom pass through untouched.
 */
export const FloatingTouchJoystick: React.FC<FloatingTouchJoystickProps> = ({
  containerRef,
  size = 98,
  knobSize = 40,
  rotatedLandscape = false,
  enabled = true,
  onChange,
}) => {
  const [visual, setVisual] = useState<{
    visible: boolean;
    x: number;
    y: number;
    kx: number;
    ky: number;
  }>({ visible: false, x: 0, y: 0, kx: 0, ky: 0 });

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const rotatedRef = useRef(rotatedLandscape);
  rotatedRef.current = rotatedLandscape;

  useEffect(() => {
    const el = containerRef.current;
    if (!enabled || !el) return;

    const maxRadius = (size - knobSize) * 0.46;
    const DRAG_START_PX = 9;
    let activeTouchId: number | null = null;
    let originLocalX = 0;
    let originLocalY = 0;
    let dragging = false;

    const clientToLocal = (clientX: number, clientY: number) => {
      const rect = el.getBoundingClientRect();
      if (rotatedRef.current) {
        return {
          x: clientY - rect.top,
          y: rect.right - clientX,
          width: rect.height,
        };
      }
      return {
        x: clientX - rect.left,
        y: clientY - rect.top,
        width: rect.width,
      };
    };

    const reset = () => {
      const wasActive = dragging;
      activeTouchId = null;
      dragging = false;
      if (wasActive) {
        setVisual((prev) => (prev.visible ? { visible: false, x: 0, y: 0, kx: 0, ky: 0 } : prev));
        onChangeRef.current({ x: 0, y: 0 });
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        reset();
        return;
      }
      // Ignore touches originating on HUD buttons/controls/modals
      const target = e.target as Element | null;
      if (target && target.closest('button, a, input, select, textarea, .modal-backdrop, .partner-modal-backdrop, .adventure-kit-dock')) {
        return;
      }
      const t = e.touches[0];
      const pt = clientToLocal(t.clientX, t.clientY);
      // Restrict floating joystick strictly to the LEFT half of the 3D viewport
      // so the RIGHT half remains dedicated to smooth 3D camera orbit & viewing angles.
      if (pt.x > pt.width * 0.5) {
        reset();
        return;
      }
      activeTouchId = t.identifier;
      originLocalX = pt.x;
      originLocalY = pt.y;
      dragging = false;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (activeTouchId === null) return;
      if (e.touches.length !== 1) {
        reset();
        return;
      }
      let touch: Touch | null = null;
      for (let i = 0; i < e.touches.length; i++) {
        if (e.touches[i].identifier === activeTouchId) {
          touch = e.touches[i];
          break;
        }
      }
      if (!touch) {
        reset();
        return;
      }

      const pt = clientToLocal(touch.clientX, touch.clientY);
      const dx = pt.x - originLocalX;
      const dy = pt.y - originLocalY;
      const dist = Math.hypot(dx, dy);

      if (!dragging) {
        if (dist < DRAG_START_PX) return;
        dragging = true;
      }

      if (e.cancelable) e.preventDefault();

      const clamped = Math.min(dist, maxRadius);
      const ang = Math.atan2(dy, dx);
      const kx = dist > 1e-3 ? Math.cos(ang) * clamped : 0;
      const ky = dist > 1e-3 ? Math.sin(ang) * clamped : 0;

      setVisual({
        visible: true,
        x: originLocalX,
        y: originLocalY,
        kx,
        ky,
      });

      const nx = maxRadius > 0 ? kx / maxRadius : 0;
      const ny = maxRadius > 0 ? ky / maxRadius : 0;
      if (Math.hypot(nx, ny) < 0.08) {
        onChangeRef.current({ x: 0, y: 0 });
      } else {
        onChangeRef.current({ x: nx, y: ny });
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (activeTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === activeTouchId) {
          reset();
          break;
        }
      }
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
      reset();
    };
  }, [containerRef, enabled, size, knobSize]);

  if (!enabled || !visual.visible) return null;

  return (
    <div
      className="virtual-joystick active floating-touch-joystick"
      aria-hidden="true"
      style={{
        position: 'absolute',
        left: visual.x,
        top: visual.y,
        width: size,
        height: size,
        transform: 'translate(-50%, -50%)',
        pointerEvents: 'none',
        zIndex: 28,
      }}
    >
      <span className="vj-tick n" aria-hidden="true" />
      <span className="vj-tick s" aria-hidden="true" />
      <span className="vj-tick w" aria-hidden="true" />
      <span className="vj-tick e" aria-hidden="true" />
      <div
        className="vj-knob"
        style={{
          width: knobSize,
          height: knobSize,
          transform: `translate3d(${visual.kx}px, ${visual.ky}px, 0)`,
        }}
      />
    </div>
  );
};
