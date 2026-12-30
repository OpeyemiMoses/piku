import React, { useMemo, useState } from 'react';
import { ModalSelect } from '../../shared/components/ModalSelect.tsx';
import { CoinValue } from '../../shared/components/UiIcons.tsx';
import { DEST_THEME, HOME_DECOR_THEMES } from '../stage/models.constants.ts';

export interface FriendHomeVisitState {
  visitId?: string | null;
  companionId: string;
  companionName: string;
  hostOwnerUserId?: string;
  hostOwnerName?: string;
  hostUsername?: string;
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

export interface ActiveHomeVisitorItem {
  visitId: string;
  visitorUserId: string;
  visitorCompanionId: string;
  visitorName: string;
  visitorSpeciesId: string;
  visitorOutfitState: string;
  visitorOwnerName: string;
  visitorUsername: string;
  x: number;
  z: number;
  yaw: number;
  animationClip: string;
  startedAt: string;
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

export interface FriendRequestItem {
  id: string;
  status: string;
  senderUserId: string;
  senderCompanionId: string;
  senderCompanionName: string;
  senderPetHandle: string;
  senderOwnerName: string;
  senderSpeciesId: string;
  targetUserId: string;
  targetCompanionId: string;
  targetCompanionName: string;
  targetPetHandle: string;
  targetOwnerName: string;
  targetSpeciesId: string;
  createdAt: string;
}

export interface PlayerSearchHit {
  companionId: string;
  companionName: string;
  petHandle: string;
  speciesId: string;
  ownerUserId: string;
  ownerName: string;
  destinationId: string;
  isOnline: boolean;
  friendshipStatus: 'none' | 'friends' | 'outgoing_pending' | 'incoming_pending';
}

export interface WorldMeetupItem {
  id: string;
  hostUserId: string;
  hostCompanionId: string;
  hostOwnerName: string;
  hostPetName: string;
  destinationId: string;
  title: string;
  spotX: number;
  spotZ: number;
  status: string;
  attendeeCount: number;
  joinedByMe: boolean;
  isHost: boolean;
  attendees: Array<{ userId: string; petName: string; ownerName: string }>;
  createdAt: string;
}

export interface FriendsPanelProps {
  companionId: string;
  companionName: string;
  myPetHandle?: string;
  presence: any[];
  relationships: any[];
  encounters: any[];
  trades: any[];
  friendRequests: { incoming: FriendRequestItem[]; outgoing: FriendRequestItem[] };
  meetups: WorldMeetupItem[];
  activeHomeVisitors?: ActiveHomeVisitorItem[];
  inventoryCatalogue: Record<string, any>;
  visitingHome: FriendHomeVisitState | null;
  visitChat: VisitChatState | null;
  busy: boolean;
  onKickVisitor?: (visitId: string, visitorName: string) => void;
  onSearchPlayers: (query: string) => Promise<PlayerSearchHit[]>;
  onSendFriendRequest: (targetCompanionId: string, targetName: string) => void;
  onRespondFriendRequest: (requestId: string, action: 'accept' | 'decline' | 'cancel') => void;
  onRemoveFriend: (targetCompanionId: string, targetName: string) => void;
  onJoinWorld: (destinationId: string, friendName: string) => void;
  onOpenOwnerChat: (target: { userId: string; companionId?: string | null; ownerName: string; petName: string; petHandle: string; isOnline?: boolean }) => void;
  onCreateMeetup: (destinationId: string, title: string) => void;
  onJoinMeetup: (meetupId: string) => void;
  onCloseMeetup: (meetupId: string) => void;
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
  myPetHandle,
  presence,
  relationships,
  encounters,
  trades,
  friendRequests,
  meetups,
  activeHomeVisitors = [],
  inventoryCatalogue,
  visitingHome,
  visitChat,
  busy,
  onKickVisitor,
  onSearchPlayers,
  onSendFriendRequest,
  onRespondFriendRequest,
  onRemoveFriend,
  onJoinWorld,
  onOpenOwnerChat,
  onCreateMeetup,
  onJoinMeetup,
  onCloseMeetup,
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
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PlayerSearchHit[] | null>(null);
  const [searching, setSearching] = useState(false);

  const [meetupDest, setMeetupDest] = useState('park');
  const [meetupTitle, setMeetupTitle] = useState('');

  const visitThemeLabel = visitingHome
    ? (HOME_DECOR_THEMES.find((t) => t.id === visitingHome.homeDecorTheme)?.label ?? 'Meadow Sunbeam')
    : null;

  const destinationOptions = useMemo(
    () =>
      Object.entries(DEST_THEME)
        .filter(([id]) => id !== 'home')
        .map(([id, info]) => ({
          value: id,
          label: info.label,
          icon: info.emoji,
          subtitle: 'Host an owner meetup in this world',
        })),
    [],
  );

  const friendCompIds = useMemo(
    () =>
      new Set(
        relationships
          .filter((r) => ['friend', 'close_friend'].includes(r.stage) && !r.muted)
          .map((r) => String(r.otherCompanionId)),
      ),
    [relationships],
  );

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setSearching(true);
    try {
      const hits = await onSearchPlayers(q);
      setSearchResults(hits);
    } finally {
      setSearching(false);
    }
  };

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

      {!visitingHome && activeHomeVisitors.length > 0 && (
        <div
          className="clean-card"
          style={{
            background: 'linear-gradient(135deg, #fffbeb 0%, #fff7ed 100%)',
            border: '1.5px solid rgba(217, 119, 6, 0.35)',
          }}
        >
          <div className="section-kicker" style={{ color: '#b45309' }}>Live Guests in Your Sanctuary</div>
          <h2 className="section-heading" style={{ marginBottom: 8 }}>
            🏡 Visitors in Your Home ({activeHomeVisitors.length})
          </h2>
          {activeHomeVisitors.map((v) => (
            <div key={v.visitId} className="list-row" style={{ flexWrap: 'wrap', gap: 8 }}>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 800 }}>
                  🐾 {v.visitorName}{' '}
                  {v.visitorUsername && (
                    <span style={{ fontSize: 12, fontWeight: 700, color: '#6b7280' }}>@{v.visitorUsername}</span>
                  )}
                </div>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                  Owner: {v.visitorOwnerName} is hanging out in your sanctuary right now
                </div>
              </div>
              {onKickVisitor && (
                <button
                  type="button"
                  className="btn-mist danger"
                  style={{ padding: '7px 12px', fontSize: 12, fontWeight: 800 }}
                  disabled={busy}
                  onClick={() => onKickVisitor(v.visitId, v.visitorName)}
                >
                  🚪 Kick Out
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* 1. FIND REAL FRIENDS BY @USERNAME */}
      <div className="clean-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
          <div>
            <div className="section-kicker">Add Real Players</div>
            <h2 className="section-heading">🔍 Find Friends by @username</h2>
          </div>
          {myPetHandle && (
            <span
              style={{
                fontSize: 11.5,
                fontWeight: 800,
                padding: '4px 10px',
                borderRadius: 999,
                background: '#f3f4f6',
                color: '#111114',
              }}
            >
              Your Handle: {myPetHandle}
            </span>
          )}
        </div>

        <form onSubmit={handleSearch} style={{ display: 'flex', gap: 8 }}>
          <input
            className="piku-input"
            style={{ flex: 1, padding: '9px 12px', fontSize: 13 }}
            placeholder="Search @username (e.g. @opeyemi), owner name, or pet name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <button type="submit" className="btn-black" style={{ padding: '9px 14px', fontSize: 12.5 }} disabled={searching || !searchQuery.trim()}>
            {searching ? 'Searching...' : 'Search'}
          </button>
        </form>

        {searchResults && (
          <div style={{ marginTop: 10 }}>
            {searchResults.length === 0 ? (
              <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                No real players matched &ldquo;{searchQuery}&rdquo;. Ask your friend for their @username!
              </div>
            ) : (
              searchResults.map((hit) => (
                <div key={hit.companionId} className="list-row" style={{ flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 6 }}>
                      {hit.isOnline && (
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#16a34a', display: 'inline-block' }} />
                      )}
                      <span>{hit.companionName}</span>
                      <span style={{ fontSize: 12, fontWeight: 700, color: '#6b7280' }}>{hit.petHandle}</span>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                      Owner: {hit.ownerName} · {hit.isOnline ? 'Online now' : `Offline · Last at ${DEST_THEME[hit.destinationId]?.label ?? hit.destinationId}`}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {hit.friendshipStatus === 'friends' ? (
                      <span style={{ fontSize: 11.5, fontWeight: 800, color: '#157347', padding: '5px 10px', borderRadius: 999, background: '#ecfdf3' }}>
                        ✓ Friends
                      </span>
                    ) : hit.friendshipStatus === 'outgoing_pending' ? (
                      <span style={{ fontSize: 11.5, fontWeight: 800, color: '#6b7280', padding: '5px 10px', borderRadius: 999, background: '#f3f4f6' }}>
                        Request Sent
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="btn-black"
                        style={{ padding: '6px 12px', fontSize: 12 }}
                        disabled={busy}
                        onClick={() => {
                          onSendFriendRequest(hit.companionId, hit.companionName);
                          setSearchResults((prev) =>
                            prev ? prev.map((x) => (x.companionId === hit.companionId ? { ...x, friendshipStatus: 'outgoing_pending' } : x)) : prev,
                          );
                        }}
                      >
                        + Add Friend
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-mist"
                      style={{ padding: '6px 10px', fontSize: 12 }}
                      onClick={() =>
                        onOpenOwnerChat({
                          userId: hit.ownerUserId,
                          companionId: hit.companionId,
                          ownerName: hit.ownerName,
                          petName: hit.companionName,
                          petHandle: hit.petHandle,
                          isOnline: hit.isOnline,
                        })
                      }
                    >
                      💬 Message
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* 2. INCOMING / OUTGOING FRIEND REQUESTS */}
      {(friendRequests.incoming.length > 0 || friendRequests.outgoing.length > 0) && (
        <div className="clean-card" style={{ border: '1.5px solid rgba(59, 130, 246, 0.25)', background: '#f8fbff' }}>
          <div className="section-kicker" style={{ color: '#1d4ed8' }}>Friend Requests</div>
          <h2 className="section-heading" style={{ marginBottom: 8 }}>
            ✉️ Pending Requests ({friendRequests.incoming.length + friendRequests.outgoing.length})
          </h2>
          {friendRequests.incoming.map((req) => (
            <div key={req.id} className="list-row" style={{ flexWrap: 'wrap', gap: 8 }}>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 800 }}>{req.senderPetHandle}</div>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                  Owner {req.senderOwnerName} wants to become friends
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="btn-black"
                  style={{ padding: '6px 12px', fontSize: 12 }}
                  disabled={busy}
                  onClick={() => onRespondFriendRequest(req.id, 'accept')}
                >
                  ✓ Accept
                </button>
                <button
                  type="button"
                  className="btn-mist danger"
                  style={{ padding: '6px 10px', fontSize: 12 }}
                  disabled={busy}
                  onClick={() => onRespondFriendRequest(req.id, 'decline')}
                >
                  Decline
                </button>
              </div>
            </div>
          ))}
          {friendRequests.outgoing.map((req) => (
            <div key={req.id} className="list-row" style={{ flexWrap: 'wrap', gap: 8 }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 800 }}>Sent to {req.targetPetHandle}</div>
                <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>Waiting for {req.targetOwnerName} to accept</div>
              </div>
              <button
                type="button"
                className="btn-mist"
                style={{ padding: '6px 10px', fontSize: 11.5 }}
                disabled={busy}
                onClick={() => onRespondFriendRequest(req.id, 'cancel')}
              >
                Cancel
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 3. OWNER MEETUPS (HOST + 1-CLICK TELEPORT JOIN + +20 STAR COIN BONUS) */}
      <div className="clean-card">
        <div className="section-kicker">Shared World Gatherings</div>
        <h2 className="section-heading" style={{ marginBottom: 6 }}>
          🎉 Owner Meetups ({meetups.length})
        </h2>
        <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 10 }}>
          Host a meetup to notify your friends, or join any active meetup in 1 click for a shared <b>+20 Star Coin</b> bonus!
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onCreateMeetup(meetupDest, meetupTitle.trim() || `${DEST_THEME[meetupDest]?.label ?? 'World'} Hangout`);
            setMeetupTitle('');
          }}
          style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}
        >
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 170px' }}>
              <ModalSelect
                kicker="Meetup Location"
                title="Choose Meetup World"
                value={meetupDest}
                onChange={setMeetupDest}
                options={destinationOptions}
              />
            </div>
            <input
              className="piku-input"
              style={{ flex: '1 1 180px', padding: '9px 12px', fontSize: 13 }}
              placeholder="Meetup title (e.g. Sunset Picnic!)"
              maxLength={80}
              value={meetupTitle}
              onChange={(e) => setMeetupTitle(e.target.value)}
            />
          </div>
          <button type="submit" className="btn-black" style={{ padding: '9px 14px', fontSize: 12.5 }} disabled={busy}>
            📣 Host Meetup &amp; Notify Friends
          </button>
        </form>

        {meetups.length === 0 ? (
          <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
            No live meetups open right now. Host one above to gather real owners together!
          </div>
        ) : (
          meetups.map((m) => {
            const dTheme = DEST_THEME[m.destinationId] ?? DEST_THEME.park;
            return (
              <div key={m.id} className="list-row" style={{ flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 800 }}>
                    {dTheme.emoji} {m.title}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                    Host: {m.hostOwnerName} ({m.hostPetName}) · {dTheme.label} · {m.attendeeCount} joined
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn-black"
                    style={{
                      padding: '7px 12px',
                      fontSize: 12,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                    }}
                    disabled={busy}
                    onClick={() => onJoinMeetup(m.id)}
                  >
                    {m.joinedByMe ? (
                      'Go to Meetup'
                    ) : (
                      <>
                        <span>Join (+</span>
                        <CoinValue amount={20} size={13} />
                        <span>)</span>
                      </>
                    )}
                  </button>
                  {m.isHost && (
                    <button
                      type="button"
                      className="btn-mist danger"
                      style={{ padding: '7px 10px', fontSize: 12 }}
                      disabled={busy}
                      onClick={() => onCloseMeetup(m.id)}
                    >
                      End
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 4. REAL PLAYERS NEARBY (ZERO FILLER BOTS) */}
      <div className="clean-card">
        <div className="section-kicker">Real Shared World</div>
        <h2 className="section-heading" style={{ marginBottom: 8 }}>
          Real Players Nearby ({presence.length})
        </h2>
        {presence.length === 0 && (
          <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>
            No other real players are exploring right now. Share your handle ({myPetHandle ?? companionName}) or host a Meetup to explore together!
          </p>
        )}
        {presence.map((p) => {
          const isVisitingThis = visitingHome?.companionId === p.companionId;
          const alreadyFriend = Boolean(p.isFriend) || friendCompIds.has(p.companionId);
          return (
            <div key={p.companionId} className="list-row" style={{ flexWrap: 'wrap', gap: 8 }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      background: p.isOnline ? '#16a34a' : '#9ca3af',
                      display: 'inline-block',
                    }}
                  />
                  <span>{p.companionName}</span>
                  {p.petHandle && p.petHandle !== p.companionName && (
                    <span style={{ fontSize: 12, fontWeight: 700, color: '#6b7280' }}>{p.petHandle}</span>
                  )}
                  <span
                    style={{
                      fontSize: 10.5,
                      fontWeight: 800,
                      padding: '2px 7px',
                      borderRadius: 999,
                      background: p.isOnline ? '#ecfdf3' : '#f3f4f6',
                      color: p.isOnline ? '#157347' : '#6b7280',
                    }}
                  >
                    {p.isOnline ? 'Online now' : 'Offline'}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                  Owner: {p.ownerName ?? 'Player'} · At {DEST_THEME[p.destinationId]?.label ?? p.destinationId}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {!alreadyFriend && (
                  <button
                    className="btn-black"
                    style={{ padding: '7px 11px', fontSize: 12 }}
                    disabled={busy}
                    onClick={() => onSendFriendRequest(p.companionId, p.companionName)}
                  >
                    + Add Friend
                  </button>
                )}
                {p.destinationId && p.destinationId !== 'home' && (
                  <button
                    className="btn-mist"
                    style={{ padding: '7px 11px', fontSize: 12 }}
                    disabled={busy}
                    onClick={() => onJoinWorld(p.destinationId, p.companionName)}
                  >
                    🧭 Join World
                  </button>
                )}
                {p.ownerUserId && (
                  <button
                    className="btn-mist"
                    style={{ padding: '7px 11px', fontSize: 12 }}
                    disabled={busy}
                    onClick={() =>
                      onOpenOwnerChat({
                        userId: p.ownerUserId,
                        companionId: p.companionId,
                        ownerName: p.ownerName ?? 'Owner',
                        petName: p.companionName,
                        petHandle: p.petHandle ?? p.companionName,
                        isOnline: Boolean(p.isOnline),
                      })
                    }
                  >
                    💬 Chat Owner
                  </button>
                )}
                <button
                  className="btn-mist"
                  style={{ padding: '7px 11px', fontSize: 12 }}
                  disabled={busy}
                  onClick={() => onSayHello(p.companionId, p.companionName)}
                >
                  👋 Say Hello
                </button>
                <button
                  className="btn-mist"
                  style={{ padding: '7px 11px', fontSize: 12, opacity: !p.isOnline && !isVisitingThis ? 0.55 : 1 }}
                  disabled={busy || (!p.isOnline && !isVisitingThis)}
                  title={!p.isOnline && !isVisitingThis ? 'You can only visit a player while they are online' : 'Visit their home'}
                  onClick={() =>
                    isVisitingThis ? onLeaveFriendHome() : onVisitHome(p.companionId)
                  }
                >
                  {isVisitingThis ? '↩ Leave Home' : p.isOnline ? '🏡 Visit Home' : '🌙 Offline'}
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

      {/* 5. TRADES */}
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
            if (Number(tr.offerCoins) > 0) offerParts.push(`${tr.offerCoins} Star Coins`);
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
                    <div style={{ fontSize: 11.5, color: 'var(--muted)', fontStyle: 'italic' }}>&ldquo;{tr.note}&rdquo;</div>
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

      {/* 6. MY FRIENDS & RELATIONSHIPS */}
      <div className="clean-card">
        <div className="section-kicker">Friends &amp; Bonds</div>
        <h2 className="section-heading" style={{ marginBottom: 8 }}>
          My Friendships ({relationships.length})
        </h2>
        {relationships.length === 0 && (
          <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)' }}>
            No friendships yet. Search a friend&apos;s @username above or meet a real player while exploring!
          </p>
        )}
        {relationships.map((r) => {
          const isVisitingThis = visitingHome?.companionId === r.otherCompanionId;
          const isTrueFriend = ['friend', 'close_friend'].includes(r.stage);
          return (
            <div key={r.id} className="list-row" style={{ display: 'block' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <div>
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      background: r.otherIsOnline ? '#16a34a' : '#d1d5db',
                      display: 'inline-block',
                      marginRight: 6,
                    }}
                  />
                  <strong>{r.otherCompanionName}</strong>{' '}
                  {r.otherPetHandle && r.otherPetHandle !== r.otherCompanionName && (
                    <span style={{ fontSize: 12, fontWeight: 700, color: '#6b7280', marginLeft: 3 }}>
                      {r.otherPetHandle}
                    </span>
                  )}
                  <span style={{ fontSize: 11, fontWeight: 800, color: '#157347', marginLeft: 6 }}>
                    {r.stage.replace('_', ' ')}
                  </span>
                  {r.otherOwnerName && (
                    <span style={{ fontSize: 11.5, color: 'var(--muted)', marginLeft: 6 }}>
                      ({r.otherOwnerName})
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {r.otherDestinationId && r.otherDestinationId !== 'home' && (
                    <button
                      type="button"
                      className="btn-black"
                      style={{ padding: '5px 10px', fontSize: 11.5 }}
                      disabled={busy}
                      onClick={() => onJoinWorld(r.otherDestinationId, r.otherCompanionName)}
                    >
                      🧭 Join {DEST_THEME[r.otherDestinationId]?.label ?? r.otherDestinationId}
                    </button>
                  )}
                  {r.otherOwnerUserId && (
                    <button
                      type="button"
                      className="btn-mist"
                      style={{ padding: '5px 10px', fontSize: 11.5 }}
                      disabled={busy}
                      onClick={() =>
                        onOpenOwnerChat({
                          userId: r.otherOwnerUserId,
                          companionId: r.otherCompanionId,
                          ownerName: r.otherOwnerName ?? 'Owner',
                          petName: r.otherCompanionName,
                          petHandle: r.otherPetHandle ?? r.otherCompanionName,
                          isOnline: Boolean(r.otherIsOnline),
                        })
                      }
                    >
                      💬 Chat
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-mist"
                    style={{ padding: '5px 10px', fontSize: 11.5, opacity: !r.otherIsOnline && !isVisitingThis ? 0.55 : 1 }}
                    disabled={busy || (!r.otherIsOnline && !isVisitingThis)}
                    title={!r.otherIsOnline && !isVisitingThis ? 'You can only visit a friend while they are online' : 'Visit their home'}
                    onClick={() =>
                      isVisitingThis ? onLeaveFriendHome() : onVisitHome(r.otherCompanionId)
                    }
                  >
                    {isVisitingThis ? '↩ Leave' : r.otherIsOnline ? '🏡 Visit' : '🌙 Offline'}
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
                  {isTrueFriend && (
                    <button
                      type="button"
                      className="btn-mist danger"
                      style={{ padding: '5px 9px', fontSize: 11.5 }}
                      disabled={busy}
                      onClick={() => onRemoveFriend(r.otherCompanionId, r.otherCompanionName)}
                    >
                      Remove
                    </button>
                  )}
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
