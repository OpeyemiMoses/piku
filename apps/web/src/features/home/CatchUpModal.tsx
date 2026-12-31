import React from 'react';
import { createPortal } from 'react-dom';
import { getModalPortalRoot } from '../../shared/lib/portal-root.ts';
import { StopCircleIcon, VolumeOnIcon } from '../../shared/components/UiIcons.tsx';

export interface CatchUpPayload {
  awayMinutes: number;
  hasNewActivity: boolean;
  selfCareActions?: string[];
  needsComfort?: boolean;
  latestDiary: {
    id: string;
    title: string;
    body: string;
    connector_used?: string | null;
    created_at?: string;
  } | null;
  friendsMet: Array<{
    id: string;
    friendName: string;
    destinationName: string;
    summary: string;
  }>;
  recentFinds: Array<{
    id: string;
    itemId: string;
    itemName: string;
    emoji: string;
    destinationName: string;
  }>;
  highlights: Array<{
    id: string;
    type: string;
    summary: string;
    destinationName: string;
  }>;
}

interface CatchUpModalProps {
  companionName: string;
  emotionLabel: string;
  accentBg: string;
  accentText: string;
  data: CatchUpPayload;
  isListeningRecap?: boolean;
  onListenRecap?: (summaryText: string) => void;
  onStopRecap?: () => void;
  onDismiss: () => void;
  onOpenDiary: () => void;
  onComfortPet?: () => void;
}

function formatAwayLabel(mins: number): string {
  if (mins < 2) return 'Just now while you stepped away';
  if (mins < 60) return `While you were away (${mins}m)`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `While you were away (${hrs}h ${rem}m)` : `While you were away (${hrs}h)`;
}

export const CatchUpModal: React.FC<CatchUpModalProps> = ({
  companionName,
  emotionLabel,
  accentBg,
  accentText,
  data,
  isListeningRecap = false,
  onListenRecap,
  onStopRecap,
  onDismiss,
  onOpenDiary,
  onComfortPet,
}) => {
  const buildSpokenSummary = (): string => {
    const parts: string[] = [
      `Welcome back! I am ${companionName}, and I am feeling ${emotionLabel} right now.`,
    ];
    if (data.selfCareActions && data.selfCareActions.length > 0) {
      parts.push(`While you were away, ${data.selfCareActions.slice(0, 2).join('. ')}.`);
    }
    if (data.recentFinds.length > 0) {
      const names = data.recentFinds.slice(0, 3).map((f) => f.itemName).join(', ');
      parts.push(`I discovered ${names}.`);
    }
    if (data.friendsMet.length > 0) {
      const first = data.friendsMet[0];
      parts.push(`I also hung out with ${first.friendName} at ${first.destinationName}.`);
    }
    if (data.latestDiary?.body) {
      parts.push(data.latestDiary.body.slice(0, 260));
    }
    return parts.join(' ');
  };

  return createPortal(
    <div className="modal-backdrop" style={{ zIndex: 10020 }} onClick={onDismiss}>
      <div className="modal-sheet catchup-sheet" onClick={(e) => e.stopPropagation()}>
        <button className="icon-circle modal-close" onClick={onDismiss} aria-label="Close">
          ✕
        </button>

        <div style={{ flexShrink: 0, paddingRight: 40 }}>
          <div className="catchup-pill" style={{ background: accentBg, color: accentText }}>
            <span>✨</span>
            <span>{formatAwayLabel(data.awayMinutes)}</span>
          </div>

          <h2 className="section-heading" style={{ fontSize: 19, lineHeight: 1.25, margin: '8px 0 4px' }}>
            Welcome back! {companionName} has been living its own life
          </h2>
          <p style={{ margin: '0 0 12px', fontSize: 12.5, color: 'var(--muted)', fontWeight: 600 }}>
            Currently feeling <b>{emotionLabel}</b>. Here is what {companionName} got up to while you were away.
          </p>
        </div>

        <div className="catchup-scroll">
          {/* Autonomous Self-Care (Pantry Eating & Bed Naps!) */}
          {data.selfCareActions && data.selfCareActions.length > 0 && (
            <div
              style={{
                padding: '10px 13px',
                borderRadius: 14,
                background: '#F4F9F5',
                border: '1px solid #CBE7D3',
                marginBottom: 10,
              }}
            >
              <div className="section-kicker" style={{ color: '#166534', marginBottom: 4 }}>
                🍽️ Self-Care While You Were Away
              </div>
              <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12.5, color: '#1E293B', lineHeight: 1.5 }}>
                {data.selfCareActions.slice(0, 3).map((act, idx) => (
                  <li key={idx}>{act}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Moody / Wants Comfort Note */}
          {data.needsComfort && (
            <div
              style={{
                padding: '10px 13px',
                borderRadius: 14,
                background: '#FFF7E8',
                border: '1px solid #F4D59A',
                marginBottom: 10,
                fontSize: 12.5,
                color: '#6B4206',
                fontWeight: 600,
              }}
            >
              💛 {companionName} felt a little quiet while you were away and would really love a quick cuddle or chat!
            </div>
          )}

          {/* Self-written first-person diary postcard */}
          {data.latestDiary && (
            <div className="catchup-diary-card">
              <div className="catchup-diary-head">
                <strong>📖 {data.latestDiary.title}</strong>
                <span className="catchup-diary-badge">
                  {data.latestDiary.connector_used ? '● Fly.io Sprite' : 'Self-written'}
                </span>
              </div>
              <p className="catchup-diary-body">{data.latestDiary.body}</p>
            </div>
          )}

          {/* Recent Treasures / Finds */}
          {data.recentFinds.length > 0 && (
            <div className="catchup-section">
              <div className="section-kicker" style={{ marginBottom: 6 }}>
                ✦ Treasures Discovered
              </div>
              <div className="catchup-chip-row">
                {data.recentFinds.slice(0, 5).map((f) => (
                  <span key={f.id} className="catchup-chip">
                    <span>{f.emoji}</span>
                    <span>{f.itemName}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Friends Met */}
          {data.friendsMet.length > 0 && (
            <div className="catchup-section">
              <div className="section-kicker" style={{ marginBottom: 6 }}>
                🐾 Friends Encountered
              </div>
              <div className="catchup-list">
                {data.friendsMet.slice(0, 3).map((fr) => (
                  <div key={fr.id} className="catchup-row">
                    <strong>{fr.friendName}</strong>
                    <span style={{ color: 'var(--muted)' }}>at {fr.destinationName}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recent Autonomous Moments */}
          {data.highlights.length > 0 && !data.latestDiary && (
            <div className="catchup-section">
              <div className="section-kicker" style={{ marginBottom: 6 }}>
                🌿 Recent Moments
              </div>
              <div className="catchup-list">
                {data.highlights.slice(0, 3).map((h) => (
                  <div key={h.id} className="catchup-row">
                    <span>{h.summary}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="catchup-footer">
          {(onListenRecap || (data.needsComfort && onComfortPet) || data.latestDiary) && (
            <div className="catchup-secondary-row">
              {onListenRecap && (
                <button
                  type="button"
                  className={isListeningRecap ? 'btn-black' : 'btn-mist'}
                  style={{ width: '100%', whiteSpace: 'nowrap' }}
                  onClick={() => {
                    if (isListeningRecap) {
                      onStopRecap?.();
                    } else {
                      onListenRecap(buildSpokenSummary());
                    }
                  }}
                >
                  {isListeningRecap ? <StopCircleIcon size={14} /> : <VolumeOnIcon size={14} />}
                  <span>{isListeningRecap ? 'Stop Audio' : 'Listen Recap'}</span>
                </button>
              )}
              {data.latestDiary && (
                <button
                  type="button"
                  className="btn-mist"
                  style={{ width: '100%', whiteSpace: 'nowrap' }}
                  onClick={onOpenDiary}
                >
                  📖 Open Diary
                </button>
              )}
              {data.needsComfort && onComfortPet && (
                <button
                  type="button"
                  className="btn-mist"
                  style={{ width: '100%', whiteSpace: 'nowrap' }}
                  onClick={() => {
                    onDismiss();
                    onComfortPet();
                  }}
                >
                  💛 Comfort {companionName}
                </button>
              )}
            </div>
          )}
          <button
            type="button"
            className="btn-black"
            style={{ width: '100%' }}
            onClick={onDismiss}
          >
            Back to {companionName} →
          </button>
        </div>
      </div>
    </div>,
    getModalPortalRoot(),
  );
};
