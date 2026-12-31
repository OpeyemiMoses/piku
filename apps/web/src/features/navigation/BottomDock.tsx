import React, { useEffect, useRef, useState } from 'react';

export type DockTabKey = 'home' | 'closet' | 'explore' | 'diary' | 'chat' | 'friends';

function DockSvgIcon({ kind, active }: { kind: DockTabKey; active: boolean }) {
  const sw = active ? 2.3 : 1.9;
  switch (kind) {
    case 'home':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3.5 10.6 12 3.8l8.5 6.8" />
          <path d="M5.5 9.8V19a1.5 1.5 0 0 0 1.5 1.5h10A1.5 1.5 0 0 0 18.5 19V9.8" />
          <path d="M9.8 20.5v-5.2a1.2 1.2 0 0 1 1.2-1.2h2a1.2 1.2 0 0 1 1.2 1.2v5.2" />
        </svg>
      );
    case 'closet':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M8.5 4.5 5 6.5 3.5 10.5l3 1.4 1.2-2.2V19.5h8.6V9.7l1.2 2.2 3-1.4L19 6.5l-3.5-2a3.6 3.6 0 0 1-7 0Z" />
        </svg>
      );
    case 'explore':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="8.8" />
          <polygon points="15.7 8.3 13.7 13.7 8.3 15.7 10.3 10.3 15.7 8.3" fill={active ? 'currentColor' : 'none'} />
        </svg>
      );
    case 'diary':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4.5 5.8A2.3 2.3 0 0 1 6.8 3.5H19.5v16.5H6.8a2.3 2.3 0 0 0-2.3 2.3V5.8Z" />
          <path d="M4.5 19.2A2.3 2.3 0 0 1 6.8 17H19.5" />
          <path d="M9 8h6.5" />
          <path d="M9 11.5h4.5" />
        </svg>
      );
    case 'chat':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20.2 11.5c0 4.3-3.7 7.7-8.2 7.7a8.6 8.6 0 0 1-3.6-.8L4 20l1.3-3.8a7.4 7.4 0 0 1-1.5-4.7c0-4.3 3.7-7.7 8.2-7.7s8.2 3.4 8.2 7.7Z" />
          <circle cx="9" cy="11.5" r="0.8" fill="currentColor" stroke="none" />
          <circle cx="12" cy="11.5" r="0.8" fill="currentColor" stroke="none" />
          <circle cx="15" cy="11.5" r="0.8" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'friends':
      return (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="9" cy="8.2" r="3.1" />
          <path d="M3.8 18.8c0-2.8 2.3-4.8 5.2-4.8s5.2 2 5.2 4.8" />
          <circle cx="16.4" cy="9.4" r="2.4" />
          <path d="M16.4 14.3c2.2 0 4 1.5 4 4" />
        </svg>
      );
  }
}

export interface BottomDockProps {
  activeTab: DockTabKey | 'settings';
  unreadDiaries: number;
  chatBadgeCount?: number;
  friendsBadgeCount?: number;
  dockRef: React.RefObject<HTMLDivElement | null>;
  dockBtnRefs: React.MutableRefObject<Partial<Record<DockTabKey, HTMLButtonElement | null>>>;
  dockPill: { left: number; width: number; ready: boolean };
  onSelectTab: (tab: DockTabKey) => void;
}

const DOCK_ITEMS: ReadonlyArray<readonly [DockTabKey, string]> = [
  ['home', 'Home'],
  ['closet', 'Closet'],
  ['explore', 'Explore'],
  ['diary', 'Diary'],
  ['chat', 'Chat'],
  ['friends', 'Friends'],
];

export const BottomDock: React.FC<BottomDockProps> = ({
  activeTab,
  unreadDiaries,
  chatBadgeCount = 0,
  friendsBadgeCount = 0,
  dockRef,
  dockBtnRefs,
  dockPill,
  onSelectTab,
}) => {
  const [liquidStyle, setLiquidStyle] = useState<{
    left: number;
    width: number;
    scaleY: number;
    phase: 'idle' | 'stretch' | 'refit' | 'drag';
  }>({
    left: dockPill.left,
    width: dockPill.width,
    scaleY: 1,
    phase: 'idle',
  });

  const prevPillRef = useRef<{ left: number; width: number }>({
    left: dockPill.left,
    width: dockPill.width,
  });
  const timerStretchRef = useRef<number | null>(null);
  const timerSettleRef = useRef<number | null>(null);
  const draggingRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    moved: boolean;
    hoverKey: DockTabKey | null;
  }>({ active: false, pointerId: -1, startX: 0, moved: false, hoverKey: null });
  const [dragHoverKey, setDragHoverKey] = useState<DockTabKey | null>(null);

  // Two-phase Apple Liquid Glass droplet animation: STRETCH toward target -> MOVE & REFIT with elastic settle
  useEffect(() => {
    if (draggingRef.current.active) return;
    if (!dockPill.ready || dockPill.width <= 0) return;

    const prev = prevPillRef.current;
    const delta = dockPill.left - prev.left;
    const distance = Math.abs(delta);

    if (timerStretchRef.current) window.clearTimeout(timerStretchRef.current);
    if (timerSettleRef.current) window.clearTimeout(timerSettleRef.current);

    if (prev.width <= 0 || distance < 4) {
      prevPillRef.current = { left: dockPill.left, width: dockPill.width };
      setLiquidStyle({ left: dockPill.left, width: dockPill.width, scaleY: 1, phase: 'idle' });
      return;
    }

    const movingRight = delta > 0;
    const extraStretch = Math.min(distance * 0.62, Math.max(prev.width, dockPill.width) * 0.72);
    const stretchWidth = Math.max(prev.width, dockPill.width) + extraStretch;
    const stretchLeft = movingRight
      ? prev.left + distance * 0.22
      : Math.max(4, dockPill.left - extraStretch * 0.12);

    // Phase 1: Stretch & thin slightly like a real liquid droplet pulling across glass
    setLiquidStyle({
      left: stretchLeft,
      width: stretchWidth,
      scaleY: 0.88,
      phase: 'stretch',
    });

    // Phase 2: Snap-glide and refit smoothly onto target button
    timerStretchRef.current = window.setTimeout(() => {
      setLiquidStyle({
        left: dockPill.left,
        width: dockPill.width,
        scaleY: 1.03,
        phase: 'refit',
      });
      timerSettleRef.current = window.setTimeout(() => {
        setLiquidStyle({
          left: dockPill.left,
          width: dockPill.width,
          scaleY: 1,
          phase: 'idle',
        });
      }, 220);
    }, 115);

    prevPillRef.current = { left: dockPill.left, width: dockPill.width };

    return () => {
      if (timerStretchRef.current) window.clearTimeout(timerStretchRef.current);
      if (timerSettleRef.current) window.clearTimeout(timerSettleRef.current);
    };
  }, [dockPill.left, dockPill.width, dockPill.ready]);

  // Interactive Liquid Glass scrubbing: drag across dock tabs to glide & stretch the lens live
  const resolveTabAtClientX = (clientX: number): { key: DockTabKey; left: number; width: number } | null => {
    const dock = dockRef.current;
    if (!dock) return null;
    const dockRect = dock.getBoundingClientRect();
    let best: { key: DockTabKey; left: number; width: number; dist: number } | null = null;
    for (const [key] of DOCK_ITEMS) {
      const btn = dockBtnRefs.current[key];
      if (!btn) continue;
      const r = btn.getBoundingClientRect();
      const center = r.left + r.width / 2;
      const dist = Math.abs(clientX - center);
      if (!best || dist < best.dist) {
        best = { key, left: r.left - dockRect.left, width: r.width, dist };
      }
    }
    return best ? { key: best.key, left: best.left, width: best.width } : null;
  };

  const handleDockPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    draggingRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      moved: false,
      hoverKey: null,
    };
  };

  const handleDockPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = draggingRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;
    const travel = Math.abs(e.clientX - d.startX);
    if (!d.moved && travel < 8) return;
    if (!d.moved) {
      d.moved = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore pointer capture restriction
      }
    }
    const dock = dockRef.current;
    if (!dock) return;
    const dockRect = dock.getBoundingClientRect();
    const hit = resolveTabAtClientX(e.clientX);
    if (!hit) return;

    d.hoverKey = hit.key;
    setDragHoverKey(hit.key);

    const lensWidth = hit.width * 1.14;
    const rawLeft = e.clientX - dockRect.left - lensWidth / 2;
    const clampedLeft = Math.max(5, Math.min(dockRect.width - lensWidth - 5, rawLeft));
    setLiquidStyle({
      left: clampedLeft,
      width: lensWidth,
      scaleY: 0.92,
      phase: 'drag',
    });
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = draggingRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;
    const wasMoved = d.moved;
    const targetKey = d.hoverKey;
    draggingRef.current = { active: false, pointerId: -1, startX: 0, moved: false, hoverKey: null };
    setDragHoverKey(null);
    if (wasMoved) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      if (targetKey) {
        onSelectTab(targetKey);
      } else {
        setLiquidStyle({ left: dockPill.left, width: dockPill.width, scaleY: 1, phase: 'refit' });
      }
    }
  };

  const showPill = dockPill.ready && liquidStyle.width > 0 && (activeTab !== 'settings' || Boolean(dragHoverKey));

  return (
    <nav className="floating-dock-wrap" aria-label="Main navigation">
      {/* Real optical refraction filter for Apple Liquid Glass backdrop distortion */}
      <svg className="liquid-glass-svg-defs" width="0" height="0" aria-hidden="true" focusable="false">
        <defs>
          <filter id="piku-liquid-glass-refract" x="-12%" y="-12%" width="124%" height="124%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.014 0.036"
              numOctaves="2"
              seed="7"
              result="glassNoise"
            />
            <feGaussianBlur in="glassNoise" stdDeviation="1.4" result="smoothNoise" />
            <feDisplacementMap
              in="SourceGraphic"
              in2="smoothNoise"
              scale="10"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
          <filter id="piku-liquid-lens-refract" x="-15%" y="-15%" width="130%" height="130%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.022 0.048"
              numOctaves="2"
              seed="11"
              result="lensNoise"
            />
            <feGaussianBlur in="lensNoise" stdDeviation="1.2" result="lensSmooth" />
            <feDisplacementMap
              in="SourceGraphic"
              in2="lensSmooth"
              scale="14"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      <div
        className={`floating-dock ${liquidStyle.phase === 'drag' ? 'is-scrubbing' : ''}`}
        ref={dockRef}
        onPointerDown={handleDockPointerDown}
        onPointerMove={handleDockPointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
      >
        <div
          className={`dock-active-pill phase-${liquidStyle.phase}`}
          aria-hidden="true"
          style={{
            transform: `translate3d(${liquidStyle.left}px, 0, 0) scaleY(${liquidStyle.scaleY})`,
            width: `${liquidStyle.width}px`,
            opacity: showPill ? 1 : 0,
          }}
        />
        {DOCK_ITEMS.map(([key, label]) => {
          const isActive = dragHoverKey ? dragHoverKey === key : activeTab === key;
          return (
            <button
              key={key}
              ref={(el) => {
                dockBtnRefs.current[key] = el;
              }}
              type="button"
              aria-label={label}
              aria-current={activeTab === key ? 'page' : undefined}
              title={label}
              className={`dock-btn ${isActive ? 'active' : ''}`}
              onClick={() => onSelectTab(key)}
            >
              <span className="dock-icon">
                <DockSvgIcon kind={key} active={isActive} />
              </span>
              <span className="dock-label">
                {key === 'diary' && unreadDiaries > 0
                  ? `${label} (${unreadDiaries})`
                  : key === 'chat' && chatBadgeCount > 0
                    ? `${label} (${chatBadgeCount})`
                    : key === 'friends' && friendsBadgeCount > 0
                      ? `${label} (${friendsBadgeCount})`
                      : label}
              </span>
              {((key === 'diary' && unreadDiaries > 0) ||
                (key === 'chat' && chatBadgeCount > 0) ||
                (key === 'friends' && friendsBadgeCount > 0)) && (
                <span className="dock-dot" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
