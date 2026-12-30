import React from 'react';
import { DEST_THEME, HOME_DECOR_THEMES } from '../../lib/models.ts';

export interface FriendHomeVisitState {
  companionId: string;
  companionName: string;
  speciesId: string;
  activeOutfitState?: string;
  homeDecorTheme: string;
  placements: any[];
  wallPhotos: any[];
  trophyItemIds: string[];
  relationshipStage: string;
  familiarity: number;
  comfort: number;
}

export interface VisitChatTurn {
  speakerCompanionId: string;
  speakerName: string;
  role: 'visitor' | 'host';
  text: string;
}

export interface VisitChatState {
  topic: string;
  turns: VisitChatTurn[];
  visibleCount: number;
}

export interface FriendsPanelProps {
  companionId: string;
  companionName: string;
  presence: any[];
  relationships: any[];
  encounters: any[];
  trades: any[];
  inventoryCatalogue: Record<string, any>;
  visitingHome: FriendHomeVisitState | null;
  visitChat: VisitChatState | null;
  busy: boolean;
  onSayHello: (targetCompanionId: string, targetCompanionName: string) => void;
  onVisitHome: (targetCompanionId: string) => void;
  onLeaveFriendHome: () => void;
  onStartVisitChat: () => void;
  onOpenGift: (targetCompanionId: string, targetCompanionName: string) => void;
  onOpenTrade: (targetCompanionId: string, targetCompanionName: string) => void;
  onRespondTrade: (tradeId: string, action: 'accept' | 'decline' | 'cancel') => void;
  onOpenReport: (targetCompanionId: string, targetCompanionName: string) => void;
  onBlock: (targetCompanionId: string, targetCompanionName: string) => void;
}

export const FriendsPanel: React.FC<FriendsPanelProps> = ({
  companionId,
  companionName,
  presence,
  relationships,
  encounters,
  trades,
  inventoryCatalogue,
  visitingHome,
  visitChat,
  busy,
  onSayHello,
  onVisitHome,
  onLeaveFriendHome,
  onStartVisitChat,
  onOpenGift,
  onOpenTrade,
  onRespondTrade,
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
                Style: {visitThemeLabel} · Tap {visitingHome.companionName} or play with toys together!
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-black"
                style={{ padding: '8px 12px', fontSize: 12 }}
                disabled={busy}
                onClick={onStartVisitChat}
              >
                💬 {visitChat ? 'Next Topic' : 'Chat Together'}
              </button>
              <button
                type="button"
                className="btn-mist"
                style={{ padding: '8px 12px', fontSize: 12 }}
                disabled={busy}
                onClick={() => onOpenGift(visitingHome.companionId, visitingHome.companionName)}
              >
                🎁 Gift
              </button>
              <button
                type="button"
                className="btn-mist"
                style={{ padding: '8px 12px', fontSize: 12 }}
                onClick={onLeaveFriendHome}
              >
                ↩ Leave
              </button>
            </div>
          </div>

          {visitChat && visitChat.turns.length > 0 && (
            <div
              style={{
                marginTop: 12,
                paddingTop: 12,
                borderTop: '1px solid rgba(26, 152, 89, 0.18)',
                display: 'flex',
                flexDirection: 'column',
                gap: 7,
              }}
            >
              <div style={{ fontSize: 11, fontWeight: 800, color: '#157347', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                💬 {companionName} &amp; {visitingHome.companionName} · {visitChat.topic}
              </div>
              {visitChat.turns.slice(0, visitChat.visibleCount).map((turn, idx) => (
                <div
                  key={`${turn.speakerCompanionId}_${idx}`}
                  style={{
                    alignSelf: turn.role === 'visitor' ? 'flex-start' : 'flex-end',
                    maxWidth: '88%',
                    padding: '8px 11px',
                    borderRadius: 13,
                    background: turn.role === 'visitor' ? '#ffffff' : '#174632',
                    color: turn.role === 'visitor' ? '#171a1f' : '#f4fff8',
                    border: turn.role === 'visitor' ? '1px solid rgba(17,17,20,0.08)' : 'none',
                    fontSize: 12.5,
                    lineHeight: 1.4,
                    boxShadow: '0 2px 6px rgba(0,0,0,0.05)',
                  }}
                >
                  <div style={{ fontSize: 10.5, fontWeight: 900, opacity: 0.72, marginBottom: 2 }}>
                    {turn.speakerName}
                  </div>
                  <div>{turn.text}</div>
                </div>
              ))}
            </div>
          )}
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
                  style={{ padding: '7px 11px', fontSize: 12 }}
                  disabled={busy}
                  onClick={() => onOpenTrade(p.companionId, p.companionName)}
                >
                  🤝 Trade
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

      {trades.length > 0 && (
        <div className="clean-card">
          <div className="section-kicker">Consented Item Exchange</div>
          <h2 className="section-heading" style={{ marginBottom: 8 }}>
            🤝 Friend Trades ({trades.length})
          </h2>
          {trades.map((tr) => {
            const isIncoming = tr.toCompanionId === companionId;
            const isPending = tr.status === 'PENDING';
            const offerParts: string[] = [];
            if (tr.offerItemDefId) {
              offerParts.push(inventoryCatalogue[tr.offerItemDefId]?.name ?? tr.offerItemDefId);
            }
            if (Number(tr.offerCoins) > 0) offerParts.push(`🪙 ${tr.offerCoins}`);
            const reqName = inventoryCatalogue[tr.requestItemDefId]?.name ?? tr.requestItemDefId;
            return (
              <div key={tr.id} className="list-row" style={{ flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 800 }}>
                    {isIncoming
                      ? `${tr.fromCompanionName ?? 'Friend'} offers ${offerParts.join(' + ')} for your ${reqName}`
                      : `You offered ${offerParts.join(' + ')} to ${tr.toCompanionName ?? 'Friend'} for ${reqName}`}
                  </div>
                  {tr.note && (
                    <div style={{ fontSize: 11.5, color: 'var(--muted)', fontStyle: 'italic' }}>“{tr.note}”</div>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  {isPending && isIncoming ? (
                    <>
                      <button
                        type="button"
                        className="btn-black"
                        style={{ padding: '6px 11px', fontSize: 11.5 }}
                        disabled={busy}
                        onClick={() => onRespondTrade(tr.id, 'accept')}
                      >
                        ✓ Accept
                      </button>
                      <button
                        type="button"
                        className="btn-mist danger"
                        style={{ padding: '6px 10px', fontSize: 11.5 }}
                        disabled={busy}
                        onClick={() => onRespondTrade(tr.id, 'decline')}
                      >
                        Decline
                      </button>
                    </>
                  ) : isPending && !isIncoming ? (
                    <button
                      type="button"
                      className="btn-mist"
                      style={{ padding: '6px 10px', fontSize: 11.5 }}
                      disabled={busy}
                      onClick={() => onRespondTrade(tr.id, 'cancel')}
                    >
                      Cancel
                    </button>
                  ) : (
                    <span style={{ fontSize: 11, fontWeight: 800, padding: '3px 9px', borderRadius: 999, background: 'var(--mist)' }}>
                      {tr.status}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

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
                  <button
                    type="button"
                    className="btn-mist"
                    style={{ padding: '5px 10px', fontSize: 11.5 }}
                    disabled={busy}
                    onClick={() => onOpenTrade(r.otherCompanionId, r.otherCompanionName)}
                  >
                    🤝 Trade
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
