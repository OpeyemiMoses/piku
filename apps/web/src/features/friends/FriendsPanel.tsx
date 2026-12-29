import React from 'react';
import { DEST_THEME } from '../../lib/models.ts';

export interface FriendsPanelProps {
  companionName: string;
  presence: any[];
  relationships: any[];
  encounters: any[];
  busy: boolean;
  onSayHello: (targetCompanionId: string, targetCompanionName: string) => void;
  onOpenReport: (targetCompanionId: string, targetCompanionName: string) => void;
  onBlock: (targetCompanionId: string, targetCompanionName: string) => void;
}

export const FriendsPanel: React.FC<FriendsPanelProps> = ({
  presence,
  relationships,
  encounters,
  busy,
  onSayHello,
  onOpenReport,
  onBlock,
}) => {
  return (
    <>
      <div className="clean-card">
        <div className="section-kicker">Shared World Plaza</div>
        <h2 className="section-heading" style={{ marginBottom: 8 }}>
          Companions Nearby ({presence.length})
        </h2>
        {presence.length === 0 && (
          <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>
            No other companions nearby yet. Open a second browser tab, hatch another companion, and they&apos;ll appear right here!
          </p>
        )}
        {presence.map((p) => (
          <div key={p.companionId} className="list-row">
            <div>
              <div style={{ fontSize: 14, fontWeight: 800 }}>{p.companionName}</div>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                At {DEST_THEME[p.destinationId]?.label ?? p.destinationId}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                className="btn-black"
                style={{ padding: '8px 14px', fontSize: 12 }}
                disabled={busy}
                onClick={() => onSayHello(p.companionId, p.companionName)}
              >
                Say Hello
              </button>
              <button
                className="btn-mist"
                style={{ padding: '8px 11px', fontSize: 12 }}
                disabled={busy}
                onClick={() => onOpenReport(p.companionId, p.companionName)}
              >
                Report
              </button>
              <button
                className="btn-mist danger"
                style={{ padding: '8px 12px', fontSize: 12 }}
                disabled={busy}
                onClick={() => onBlock(p.companionId, p.companionName)}
              >
                Block
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="clean-card">
        <div className="section-kicker">Relationships</div>
        <h2 className="section-heading" style={{ marginBottom: 8 }}>
          Friendships ({relationships.length})
        </h2>
        {relationships.length === 0 && (
          <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>No friendships recorded yet.</p>
        )}
        {relationships.map((r) => (
          <div key={r.id} className="list-row" style={{ display: 'block' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <strong>{r.otherCompanionName}</strong>
              <span style={{ fontSize: 11, fontWeight: 800, color: '#157347' }}>{r.stage.replace('_', ' ')}</span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
              Familiarity {r.familiarity} · Comfort {r.comfort} · {r.sharedExperienceCount} shared outings
            </div>
          </div>
        ))}
        {encounters.slice(0, 4).map((e) => (
          <div key={e.id} className="list-row" style={{ display: 'block', fontSize: 12.5 }}>
            <b>{e.outcome}:</b> {e.summary}
          </div>
        ))}
      </div>
    </>
  );
};
