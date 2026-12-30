import React from 'react';

export type DockTabKey = 'home' | 'closet' | 'explore' | 'diary' | 'chat' | 'friends';

function DockSvgIcon({ kind, active }: { kind: DockTabKey; active: boolean }) {
  const sw = active ? 2.25 : 1.95;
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
  dockRef,
  dockBtnRefs,
  dockPill,
  onSelectTab,
}) => {
  return (
    <nav className="floating-dock-wrap" aria-label="Main navigation">
      <div className="floating-dock" ref={dockRef}>
        <div
          className="dock-active-pill"
          aria-hidden="true"
          style={{
            transform: `translateX(${dockPill.left}px)`,
            width: `${dockPill.width}px`,
            opacity: dockPill.ready && dockPill.width > 0 ? 1 : 0,
          }}
        />
        {DOCK_ITEMS.map(([key, label]) => {
          const isActive = activeTab === key;
          return (
            <button
              key={key}
              ref={(el) => {
                dockBtnRefs.current[key] = el;
              }}
              type="button"
              aria-label={label}
              aria-current={isActive ? 'page' : undefined}
              title={label}
              className={`dock-btn ${isActive ? 'active' : ''}`}
              onClick={() => onSelectTab(key)}
            >
              <span className="dock-icon">
                <DockSvgIcon kind={key} active={isActive} />
              </span>
              <span className="dock-label">
                {key === 'diary' && unreadDiaries > 0 ? `${label} (${unreadDiaries})` : label}
              </span>
              {key === 'diary' && unreadDiaries > 0 && <span className="dock-dot" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
