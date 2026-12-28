import React from 'react';

export interface CatchUpPayload {
  awayMinutes: number;
  hasNewActivity: boolean;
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
  onDismiss: () => void;
  onOpenDiary: () => void;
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
  onDismiss,
  onOpenDiary,
}) => {
  return (
    <div className="modal-backdrop" onClick={onDismiss}>
      <div className="modal-sheet catchup-sheet" onClick={(e) => e.stopPropagation()}>
        <button className="icon-circle modal-close" onClick={onDismiss} aria-label="Close">
          ✕
        </button>

        <div className="catchup-pill" style={{ background: accentBg, color: accentText }}>
          <span>✨</span>
          <span>{formatAwayLabel(data.awayMinutes)}</span>
        </div>

        <h2 className="section-heading" style={{ fontSize: 23, margin: '8px 0 4px' }}>
          Welcome back! {companionName} has been busy
        </h2>
        <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--muted)', fontWeight: 600 }}>
          Currently feeling <b>{emotionLabel}</b> — here’s what {companionName} got up to on their own.
        </p>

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

        <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
          {data.latestDiary && (
            <button className="btn-mist" style={{ flex: 1 }} onClick={onOpenDiary}>
              📖 Open Diary
            </button>
          )}
          <button className="btn-black" style={{ flex: 1.3 }} onClick={onDismiss}>
            Back to {companionName} →
          </button>
        </div>
      </div>
    </div>
  );
};
