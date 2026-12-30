import React from 'react';
import { PikuLogoMark } from '../../shared/components/PikuLogoMark.tsx';
import {
  BellIcon,
  CoinIcon,
  HomeReturnIcon,
  MailInboxIcon,
  SettingsGearIcon,
} from '../../shared/components/UiIcons.tsx';
import { pikuSfx } from '../../shared/lib/audio-engine.ts';
import type { Tab } from '../../app/app.constants.ts';

export interface TopHeaderBarProps {
  roomDisplayTitle: string;
  companionName: string;
  starCoins: number;
  hasCatchUp: boolean;
  isExploring: boolean;
  busy: boolean;
  unreadNotifs: number;
  ownerUnreadCount: number;
  tab: Tab;
  onSelectTab: (tab: Tab) => void;
  onOpenCatchUp: () => void;
  onReturnHome: () => void;
  onOpenNotifications: () => void;
}

export const TopHeaderBar: React.FC<TopHeaderBarProps> = ({
  roomDisplayTitle,
  companionName,
  starCoins,
  hasCatchUp,
  isExploring,
  busy,
  unreadNotifs,
  ownerUnreadCount,
  tab,
  onSelectTab,
  onOpenCatchUp,
  onReturnHome,
  onOpenNotifications,
}) => {
  return (
    <div className="app-topbar">
      <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
        <button
          type="button"
          onClick={() => {
            pikuSfx.tap();
            onSelectTab('home');
          }}
          title="PIKU Home Sanctuary"
          aria-label="PIKU Home Sanctuary"
          style={{
            border: 'none',
            background: 'transparent',
            padding: 0,
            cursor: 'pointer',
            borderRadius: 11,
            display: 'inline-flex',
            boxShadow: '0 4px 12px rgba(17, 17, 20, 0.14)',
          }}
        >
          <PikuLogoMark size={38} />
        </button>
        <div>
          <div className="topbar-title-sub">{roomDisplayTitle}</div>
          <h1 className="topbar-title">{companionName}</h1>
        </div>
      </div>

      <div className="topbar-actions">
        <button
          type="button"
          className="star-coins-pill"
          style={{ cursor: 'pointer', border: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}
          onClick={() => onSelectTab('closet')}
          title="Open Star Coin Shop & Closet"
        >
          <CoinIcon size={16} />
          <span>{starCoins}</span>
        </button>
        {hasCatchUp && (
          <button
            className="icon-circle"
            onClick={onOpenCatchUp}
            title="While You Were Away Catch-Up"
            aria-label="Open While You Were Away Catch-Up"
          >
            <MailInboxIcon size={18} />
          </button>
        )}
        {isExploring && (
          <button
            className="btn-mist"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            disabled={busy}
            onClick={onReturnHome}
          >
            <HomeReturnIcon size={16} />
            <span>Return Home</span>
          </button>
        )}
        <button
          className="icon-circle"
          style={{ position: 'relative' }}
          onClick={() => {
            pikuSfx.tap();
            onOpenNotifications();
          }}
          title={unreadNotifs > 0 ? `Notifications (${unreadNotifs} unread)` : 'Notifications'}
          aria-label={unreadNotifs > 0 ? `Open notifications (${unreadNotifs} unread)` : 'Open notifications'}
        >
          <BellIcon size={18} />
          {unreadNotifs > 0 && (
            <span
              style={{
                position: 'absolute',
                top: -3,
                right: -3,
                minWidth: 17,
                height: 17,
                padding: '0 4px',
                borderRadius: 999,
                background: '#e53935',
                color: '#ffffff',
                fontSize: 10,
                fontWeight: 900,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 2px 6px rgba(229,57,53,0.4)',
              }}
            >
              {unreadNotifs > 9 ? '9+' : unreadNotifs}
            </span>
          )}
        </button>
        <button
          className={`icon-circle ${tab === 'settings' ? 'active' : ''}`}
          style={{ position: 'relative' }}
          onClick={() => {
            pikuSfx.tap();
            onSelectTab(tab === 'settings' ? 'home' : 'settings');
          }}
          title="Settings"
          aria-label="Open Settings"
        >
          <SettingsGearIcon size={18} />
          {ownerUnreadCount > 0 && (
            <span
              style={{
                position: 'absolute',
                top: -2,
                right: -2,
                width: 10,
                height: 10,
                borderRadius: '50%',
                background: '#16a34a',
                border: '2px solid #ffffff',
              }}
            />
          )}
        </button>
      </div>
    </div>
  );
};
