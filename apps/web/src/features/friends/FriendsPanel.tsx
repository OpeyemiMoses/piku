import React from 'react';
import { DEST_THEME, HOME_DECOR_THEMES } from '../../lib/models.ts';

export interface FriendHomeVisitState {
  companionId: string;
  companionName: string;
  speciesId: string;
  homeDecorTheme: string;
  placements: any[];
  wallPhotos: any[];
  trophyItemIds: string[];
  relationshipStage: string;
  familiarity: number;
  comfort: number;
}

export interface FriendsPanelProps {
  companionName: string;
  presence: any[];
  relationships: any[];
  encounters: any[];
  visitingHome: FriendHomeVisitState | null;
  busy: boolean;
  onSayHello: (targetCompanionId: string, targetCompanionName: string) => void;
  onVisitHome: (targetCompanionId: string) => void;
  onLeaveFriendHome: () => void;
  onOpenGift: (targetCompanionId: string, targetCompanionName: string) => void;
  onOpenReport: (targetCompanionId: string, targetCompanionName: string) => void;
  onBlock: (targetCompanionId: string, targetCompanionName: string) => void;
}

export const FriendsPanel: React.FC<FriendsPanelProps> = ({
  presence,
  relationships,
  encounters,
  visitingHome,
  busy,
  onSayHello,
  onVisitHome,
  onLeaveFriendHome,
  onOpenGift,
  onOpenReport,
  onBlock,
}) => {
  const visitThemeLabel = visitingHome
    ? (HOME_DECOR_THEMES.find((t) => t.id === visitingHome.homeDecorTheme)?.label ?? 'Meadow Sunbeam')
    : null;

  return (
    <>
      {visitingHome && (
        <div
          className="clean-card"
          style={{
            background: 'linear-gradient(135deg, #eefaf2 0%, #fffaf0 100%)',
            border: '1.5px solid rgba(26, 152, 89, 0.35)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div>
              <div className="section-kicker" style={{ color: '#157347' }}>Now Visiting Friend&apos;s Sanctuary</div>
              <h2 className="section-heading">🏡 {visitingHome.companionName}&apos;s Home</h2>
              <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 3 }}>
                Style: {visitThemeLabel} · {visitingHome.placements.length} custom pieces · {visitingHome.wallPhotos.length} wall photos · {visitingHome.trophyItemIds.length} trophies
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-black"
                style={{ padding: '8px 13px', fontSize: 12 }}
                disabled={busy}
                onClick={() => onOpenGift(visitingHome.companionId, visitingHome.companionName)}
              >
                🎁 Send Gift
              </button>
              <button
                type="button"
                className="btn-mist"
                style={{ padding: '8px 13px', fontSize: 12 }}
                onClick={onLeaveFriendHome}
              >
                ↩ Back Home
              </button>
            </div>
          </div>
        </div>
      )}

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
        {presence.map((p) => {
          const isVisitingThis = visitingHome?.companionId === p.companionId;
          return (
            <div key={p.companionId} className="list-row" style={{ flexWrap: 'wrap', gap: 8 }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 800 }}>{p.companionName}</div>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                  At {DEST_THEME[p.destinationId]?.label ?? p.destinationId}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  className="btn-black"
                  style={{ padding: '7px 12px', fontSize: 12 }}
                  disabled={busy}
                  onClick={() => onSayHello(p.companionId, p.companionName)}
                >
                  Say Hello
                </button>
                <button
                  className="btn-mist"
                  style={{ padding: '7px 11px', fontSize: 12 }}
                  disabled={busy}
                  onClick={() =>
                    isVisitingThis ? onLeaveFriendHome() : onVisitHome(p.companionId)
                  }
                >
                  {isVisitingThis ? '↩ Leave Home' : '🏡 Visit Home'}
                </button>
                <button
                  className="btn-mist"
                  style={{ padding: '7px 11px', fontSize: 12 }}
                  disabled={busy}
                  onClick={() => onOpenGift(p.companionId, p.companionName)}
                >
                  🎁 Gift
                </button>
                <button
                  className="btn-mist"
                  style={{ padding: '7px 10px', fontSize: 12 }}
                  disabled={busy}
                  onClick={() => onOpenReport(p.companionId, p.companionName)}
                >
                  Report
                </button>
                <button
                  className="btn-mist danger"
                  style={{ padding: '7px 10px', fontSize: 12 }}
                  disabled={busy}
                  onClick={() => onBlock(p.companionId, p.companionName)}
                >
                  Block
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="clean-card">
        <div className="section-kicker">Relationships</div>
        <h2 className="section-heading" style={{ marginBottom: 8 }}>
          Friendships ({relationships.length})
        </h2>
        {relationships.length === 0 && (
          <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>No friendships recorded yet.</p>
        )}
        {relationships.map((r) => {
          const isVisitingThis = visitingHome?.companionId === r.otherCompanionId;
          return (
            <div key={r.id} className="list-row" style={{ display: 'block' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <div>
                  <strong>{r.otherCompanionName}</strong>{' '}
                  <span style={{ fontSize: 11, fontWeight: 800, color: '#157347', marginLeft: 4 }}>
                    {r.stage.replace('_', ' ')}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn-mist"
                    style={{ padding: '5px 10px', fontSize: 11.5 }}
                    disabled={busy}
                    onClick={() =>
                      isVisitingThis ? onLeaveFriendHome() : onVisitHome(r.otherCompanionId)
                    }
                  >
                    {isVisitingThis ? '↩ Leave' : '🏡 Visit'}
                  </button>
                  <button
                    type="button"
                    className="btn-mist"
                    style={{ padding: '5px 10px', fontSize: 11.5 }}
                    disabled={busy}
                    onClick={() => onOpenGift(r.otherCompanionId, r.otherCompanionName)}
                  >
                    🎁 Gift
                  </button>
                </div>
              </div>
              <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 3 }}>
                Familiarity {r.familiarity} · Comfort {r.comfort} · {r.sharedExperienceCount} shared outings
              </div>
            </div>
          );
        })}
        {encounters.slice(0, 4).map((e) => (
          <div key={e.id} className="list-row" style={{ display: 'block', fontSize: 12.5 }}>
            <b>{e.outcome}:</b> {e.summary}
          </div>
        ))}
      </div>
    </>
  );
};
