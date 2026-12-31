import React from 'react';
import { createPortal } from 'react-dom';
import { getModalPortalRoot } from '../../shared/lib/portal-root.ts';
import { pikuSfx } from '../../shared/lib/audio-engine.ts';

export interface NotificationItem {
  id: string;
  type?: string;
  category?: string;
  title: string;
  body: string;
  status?: string;
  read_at?: string | null;
  created_at?: string;
}

export interface NotificationDrawerModalProps {
  companionName: string;
  notifications: NotificationItem[];
  unreadCount: number;
  onClose: () => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onClearRead?: () => void;
  onNavigateTab: (tab: 'diary' | 'friends') => void;
  onOpenOwnerChat?: () => void;
}

export const NotificationDrawerModal: React.FC<NotificationDrawerModalProps> = ({
  companionName,
  notifications,
  unreadCount,
  onClose,
  onMarkRead,
  onMarkAllRead,
  onClearRead,
  onNavigateTab,
  onOpenOwnerChat,
}) => {
  const hasReadItems = notifications.some((n) => n.status === 'read' || Boolean(n.read_at));
  return createPortal(
    <div className="modal-backdrop" style={{ zIndex: 9999 }} onClick={onClose}>
      <div
        className="modal-card"
        style={{ maxWidth: 480, maxHeight: '86dvh', display: 'flex', flexDirection: 'column', gap: 12 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div>
            <div className="section-kicker">Companion Updates</div>
            <h2 className="section-heading">Notifications</h2>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {unreadCount > 0 && (
              <button
                type="button"
                className="btn-mist"
                style={{ fontSize: 12, padding: '6px 11px' }}
                onClick={() => {
                  pikuSfx.tap();
                  onMarkAllRead();
                }}
              >
                Mark all read
              </button>
            )}
            {onClearRead && hasReadItems && (
              <button
                type="button"
                className="btn-mist"
                style={{ fontSize: 12, padding: '6px 11px' }}
                onClick={() => {
                  pikuSfx.tap();
                  onClearRead();
                }}
              >
                Clear read
              </button>
            )}
            <button
              type="button"
              className="icon-circle"
              onClick={onClose}
              aria-label="Close notifications"
            >
              ✕
            </button>
          </div>
        </div>

        <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, paddingRight: 2 }}>
          {notifications.length === 0 ? (
            <div className="empty-state" style={{ padding: '24px 12px', textAlign: 'center', color: 'var(--muted)' }}>
              No notifications yet. As {companionName} explores, writes diary pages, or meets friends, updates will appear here.
            </div>
          ) : (
            notifications.map((n) => {
              const isUnread = n.status !== 'read' && !n.read_at;
              const kind = n.type ?? n.category ?? '';
              const isDiaryNotif = kind === 'diary_entry' || kind === 'new_diary';
              const isOwnerMsgNotif = kind === 'owner_message';
              const isFriendsNotif =
                kind === 'social_encounter' ||
                kind === 'friend_request' ||
                kind === 'friend_accepted' ||
                kind === 'friend_visit' ||
                kind === 'trade_offer' ||
                kind === 'meetup';
              const icon =
                isDiaryNotif
                  ? '📖'
                  : isOwnerMsgNotif
                    ? '💬'
                    : kind === 'bazaar_sale'
                      ? '🪙'
                      : isFriendsNotif
                        ? '🐾'
                        : '✨';
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    pikuSfx.tap();
                    if (isUnread) onMarkRead(n.id);
                    onClose();
                    if (isOwnerMsgNotif && onOpenOwnerChat) onOpenOwnerChat();
                    else if (isDiaryNotif) onNavigateTab('diary');
                    else if (isFriendsNotif) onNavigateTab('friends');
                  }}
                  style={{
                    textAlign: 'left',
                    width: '100%',
                    padding: '11px 13px',
                    borderRadius: 14,
                    border: isUnread ? '1.5px solid rgba(46, 134, 86, 0.35)' : '1px solid rgba(17,17,20,0.08)',
                    background: isUnread ? 'rgba(235, 250, 241, 0.92)' : '#f8f8fa',
                    cursor: 'pointer',
                    display: 'flex',
                    gap: 10,
                    alignItems: 'flex-start',
                  }}
                >
                  <span style={{ fontSize: 18, lineHeight: 1.2 }}>{icon}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <strong style={{ fontSize: 13.5, color: '#111114' }}>{n.title}</strong>
                      {isUnread && (
                        <span
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: '50%',
                            background: '#1e8e54',
                            flexShrink: 0,
                          }}
                          aria-label="Unread"
                        />
                      )}
                    </div>
                    <div style={{ fontSize: 12.5, color: '#454852', marginTop: 3, lineHeight: 1.4 }}>
                      {n.body}
                    </div>
                    <div style={{ fontSize: 11, color: '#7a7e8a', marginTop: 4 }}>
                      {n.created_at ? new Date(n.created_at).toLocaleString() : ''}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>,
    getModalPortalRoot(),
  );
};
