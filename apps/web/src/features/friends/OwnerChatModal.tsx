import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { apiFetch } from '../../shared/lib/api-client.ts';
import { ModalSelect } from '../../shared/components/ModalSelect.tsx';
import { DEST_THEME } from '../stage/models.constants.ts';
import { pikuSfx } from '../../shared/lib/audio-engine.ts';

export interface OwnerChatThread {
  otherUserId: string;
  otherOwnerName: string;
  otherPetName: string;
  otherPetHandle: string;
  otherCompanionId: string | null;
  lastBody: string;
  lastAt: string;
  unreadCount: number;
}

export interface OwnerDirectMessage {
  id: string;
  senderUserId: string;
  recipientUserId: string;
  senderName: string;
  body: string;
  isMine: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface WorldChatMessage {
  id: string;
  destinationId: string;
  senderUserId: string;
  senderCompanionId: string;
  senderOwnerName: string;
  senderPetName: string;
  body: string;
  isMine: boolean;
  createdAt: string;
}

export interface OwnerChatContact {
  userId: string;
  ownerName: string;
  petName: string;
  petHandle: string;
  isOnline?: boolean;
}

export interface OwnerChatModalProps {
  token: string;
  initialOtherUser?: OwnerChatContact | null;
  initialMode?: 'dm' | 'world';
  currentDestination: string;
  contacts: OwnerChatContact[];
  onClose: () => void;
  onUnreadChange?: (unread: number) => void;
}

export const OwnerChatModal: React.FC<OwnerChatModalProps> = ({
  token,
  initialOtherUser,
  initialMode = 'dm',
  currentDestination,
  contacts,
  onClose,
  onUnreadChange,
}) => {
  const [mode, setMode] = useState<'dm' | 'world'>(initialMode);
  const [threads, setThreads] = useState<OwnerChatThread[]>([]);
  const [activeUser, setActiveUser] = useState<OwnerChatContact | null>(initialOtherUser ?? null);
  const [dmMessages, setDmMessages] = useState<OwnerDirectMessage[]>([]);
  const [worldDest, setWorldDest] = useState<string>(
    currentDestination && currentDestination !== 'home' ? currentDestination : 'park',
  );
  const [worldMessages, setWorldMessages] = useState<WorldChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const loadThreads = useCallback(async () => {
    try {
      const res: any = await apiFetch('/api/owners/chat/threads', { token });
      const list: OwnerChatThread[] = Array.isArray(res?.threads) ? res.threads : [];
      setThreads(list);
      onUnreadChange?.(Number(res?.totalUnread ?? 0));
    } catch {
      // silent poll
    }
  }, [token, onUnreadChange]);

  const loadDm = useCallback(
    async (otherUserId: string) => {
      try {
        const res: any = await apiFetch(`/api/owners/chat/${encodeURIComponent(otherUserId)}`, { token });
        setDmMessages(Array.isArray(res?.messages) ? res.messages : []);
        void loadThreads();
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Could not load chat');
      }
    },
    [token, loadThreads],
  );

  const loadWorldChat = useCallback(
    async (dest: string) => {
      try {
        const res: any = await apiFetch(`/api/world/chat?destination=${encodeURIComponent(dest)}`, { token });
        setWorldMessages(Array.isArray(res?.messages) ? res.messages : []);
      } catch {
        // silent poll
      }
    },
    [token],
  );

  useEffect(() => {
    void loadThreads();
  }, [loadThreads]);

  useEffect(() => {
    if (mode === 'dm' && activeUser) {
      void loadDm(activeUser.userId);
      const id = window.setInterval(() => void loadDm(activeUser.userId), 3500);
      return () => window.clearInterval(id);
    }
    if (mode === 'world') {
      void loadWorldChat(worldDest);
      const id = window.setInterval(() => void loadWorldChat(worldDest), 3500);
      return () => window.clearInterval(id);
    }
    const id = window.setInterval(() => void loadThreads(), 5000);
    return () => window.clearInterval(id);
  }, [mode, activeUser, worldDest, loadDm, loadWorldChat, loadThreads]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [dmMessages.length, worldMessages.length, mode, activeUser?.userId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const worldOptions = useMemo(
    () =>
      Object.entries(DEST_THEME)
        .filter(([id]) => id !== 'home')
        .map(([id, info]) => ({
          value: id,
          label: info.label,
          icon: info.emoji,
          subtitle: 'Live owner chat channel',
        })),
    [],
  );

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setErrorMsg(null);
    try {
      if (mode === 'dm') {
        if (!activeUser) return;
        const res: any = await apiFetch(`/api/owners/chat/${encodeURIComponent(activeUser.userId)}`, {
          method: 'POST',
          token,
          body: { body: text },
        });
        if (res?.message) {
          setDmMessages((prev) => [...prev, res.message]);
        }
        setDraft('');
        pikuSfx.tap();
        void loadThreads();
      } else {
        const res: any = await apiFetch('/api/world/chat', {
          method: 'POST',
          token,
          body: { destinationId: worldDest, body: text },
        });
        if (res?.message) {
          setWorldMessages((prev) => [...prev, res.message]);
        }
        setDraft('');
        pikuSfx.tap();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const mergedContacts = useMemo(() => {
    const map = new Map<string, OwnerChatContact & { lastBody?: string; unreadCount?: number }>();
    for (const t of threads) {
      map.set(t.otherUserId, {
        userId: t.otherUserId,
        ownerName: t.otherOwnerName,
        petName: t.otherPetName,
        petHandle: t.otherPetHandle,
        lastBody: t.lastBody,
        unreadCount: t.unreadCount,
      });
    }
    for (const c of contacts) {
      const existing = map.get(c.userId);
      if (existing) {
        existing.isOnline = c.isOnline;
      } else {
        map.set(c.userId, { ...c });
      }
    }
    return [...map.values()];
  }, [threads, contacts]);

  const modalNode = (
    <div
      className="modal-backdrop"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10035,
        background: 'rgba(17, 20, 24, 0.55)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 680,
          height: 'min(82vh, 640px)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          padding: 18,
          borderRadius: 24,
          background: '#ffffff',
          boxShadow: '0 24px 64px rgba(0,0,0,0.3)',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          <div>
            <div className="section-kicker">Real Player Messaging</div>
            <h2 className="section-heading" style={{ margin: 0 }}>
              💬 Owner Chat
            </h2>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ display: 'flex', background: '#f2f3f5', borderRadius: 999, padding: 3 }}>
              <button
                type="button"
                onClick={() => {
                  pikuSfx.tap();
                  setMode('dm');
                }}
                style={{
                  border: 'none',
                  borderRadius: 999,
                  padding: '6px 12px',
                  fontSize: 12,
                  fontWeight: 800,
                  cursor: 'pointer',
                  background: mode === 'dm' ? '#111114' : 'transparent',
                  color: mode === 'dm' ? '#ffffff' : '#4b5563',
                }}
              >
                Direct Messages
              </button>
              <button
                type="button"
                onClick={() => {
                  pikuSfx.tap();
                  setMode('world');
                }}
                style={{
                  border: 'none',
                  borderRadius: 999,
                  padding: '6px 12px',
                  fontSize: 12,
                  fontWeight: 800,
                  cursor: 'pointer',
                  background: mode === 'world' ? '#111114' : 'transparent',
                  color: mode === 'world' ? '#ffffff' : '#4b5563',
                }}
              >
                World Chat
              </button>
            </div>
            <button type="button" className="icon-circle" onClick={onClose} aria-label="Close owner chat">
              ✕
            </button>
          </div>
        </div>

        {errorMsg && (
          <div
            style={{
              marginBottom: 10,
              padding: '8px 12px',
              borderRadius: 12,
              background: '#fff1f2',
              color: '#be123c',
              fontSize: 12,
              fontWeight: 700,
            }}
          >
            {errorMsg}
          </div>
        )}

        {mode === 'dm' ? (
          <div style={{ flex: 1, minHeight: 0, display: 'flex', gap: 12 }}>
            {/* Thread / Contact List */}
            <div
              style={{
                width: activeUser ? 205 : '100%',
                maxWidth: activeUser ? 205 : '100%',
                borderRight: activeUser ? '1px solid rgba(17,17,20,0.08)' : 'none',
                paddingRight: activeUser ? 10 : 0,
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                flexShrink: 0,
              }}
            >
              <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 2 }}>
                Owners &amp; Friends ({mergedContacts.length})
              </div>
              {mergedContacts.length === 0 ? (
                <div style={{ fontSize: 12.5, color: 'var(--muted)', padding: '14px 4px', lineHeight: 1.5 }}>
                  No owner conversations yet. Add a friend in the Friends tab or tap a player in Explore to message their owner directly from anywhere!
                </div>
              ) : (
                mergedContacts.map((c) => {
                  const selected = activeUser?.userId === c.userId;
                  return (
                    <button
                      key={c.userId}
                      type="button"
                      onClick={() => {
                        pikuSfx.tap();
                        setActiveUser(c);
                      }}
                      style={{
                        textAlign: 'left',
                        padding: '10px 11px',
                        borderRadius: 14,
                        border: selected ? '2px solid #111114' : '1px solid rgba(17,17,20,0.08)',
                        background: selected ? '#f4f7f5' : '#ffffff',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 2,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                        <span style={{ fontSize: 13, fontWeight: 800, color: '#111114', display: 'flex', alignItems: 'center', gap: 5 }}>
                          {c.isOnline && (
                            <span
                              style={{
                                width: 8,
                                height: 8,
                                borderRadius: '50%',
                                background: '#16a34a',
                                display: 'inline-block',
                              }}
                            />
                          )}
                          {c.ownerName}
                        </span>
                        {c.unreadCount && c.unreadCount > 0 ? (
                          <span
                            style={{
                              minWidth: 18,
                              height: 18,
                              padding: '0 5px',
                              borderRadius: 999,
                              background: '#e53935',
                              color: '#ffffff',
                              fontSize: 10,
                              fontWeight: 900,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            {c.unreadCount}
                          </span>
                        ) : null}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 700 }}>🐾 {c.petHandle}</div>
                      {c.lastBody && (
                        <div
                          style={{
                            fontSize: 11.5,
                            color: '#4b5563',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {c.lastBody}
                        </div>
                      )}
                    </button>
                  );
                })
              )}
            </div>

            {/* Active DM Thread */}
            {activeUser && (
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingBottom: 8,
                    marginBottom: 8,
                    borderBottom: '1px solid rgba(17,17,20,0.08)',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 900 }}>{activeUser.ownerName}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                      Caretaker of {activeUser.petHandle} {activeUser.isOnline ? '· Online now' : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-mist"
                    style={{ padding: '5px 10px', fontSize: 11.5 }}
                    onClick={() => setActiveUser(null)}
                  >
                    All Chats
                  </button>
                </div>

                <div
                  ref={scrollRef}
                  style={{
                    flex: 1,
                    overflowY: 'auto',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    paddingRight: 4,
                    marginBottom: 10,
                  }}
                >
                  {dmMessages.length === 0 ? (
                    <div style={{ margin: 'auto', textAlign: 'center', fontSize: 12.5, color: 'var(--muted)' }}>
                      Say hello to {activeUser.ownerName}! Plan a meetup, trade keepsakes, or share a story about your Pikus.
                    </div>
                  ) : (
                    dmMessages.map((m) => (
                      <div
                        key={m.id}
                        style={{
                          alignSelf: m.isMine ? 'flex-end' : 'flex-start',
                          maxWidth: '82%',
                          padding: '9px 12px',
                          borderRadius: 16,
                          background: m.isMine ? '#111114' : '#f3f4f6',
                          color: m.isMine ? '#ffffff' : '#111114',
                          fontSize: 13,
                          lineHeight: 1.4,
                        }}
                      >
                        <div style={{ fontSize: 10, fontWeight: 800, opacity: 0.65, marginBottom: 2 }}>
                          {m.isMine ? 'You' : m.senderName}
                        </div>
                        <div>{m.body}</div>
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={handleSend} className="chat-composer" style={{ marginTop: 0 }}>
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={`Message ${activeUser.ownerName}...`}
                    maxLength={600}
                    disabled={sending}
                  />
                  <button type="submit" className="chat-send-btn" disabled={sending || !draft.trim()} aria-label="Send message">
                    ↑
                  </button>
                </form>
              </div>
            )}
          </div>
        ) : (
          /* World Owner Chat */
          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <div style={{ flex: 1 }}>
                <ModalSelect
                  kicker="Live World Channel"
                  title="Choose World Chat Channel"
                  value={worldDest}
                  onChange={setWorldDest}
                  options={worldOptions}
                />
              </div>
            </div>

            <div
              ref={scrollRef}
              style={{
                flex: 1,
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                paddingRight: 4,
                marginBottom: 10,
              }}
            >
              {worldMessages.length === 0 ? (
                <div style={{ margin: 'auto', textAlign: 'center', fontSize: 12.5, color: 'var(--muted)' }}>
                  No messages in {DEST_THEME[worldDest]?.label ?? worldDest} yet. Say hi to other owners exploring here!
                </div>
              ) : (
                worldMessages.map((m) => (
                  <div
                    key={m.id}
                    style={{
                      alignSelf: m.isMine ? 'flex-end' : 'flex-start',
                      maxWidth: '84%',
                      padding: '9px 12px',
                      borderRadius: 16,
                      background: m.isMine ? '#111114' : '#f3f4f6',
                      color: m.isMine ? '#ffffff' : '#111114',
                      fontSize: 13,
                      lineHeight: 1.4,
                    }}
                  >
                    <div style={{ fontSize: 10.5, fontWeight: 800, opacity: 0.7, marginBottom: 2 }}>
                      {m.senderOwnerName} (🐾 {m.senderPetName})
                    </div>
                    <div>{m.body}</div>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleSend} className="chat-composer" style={{ marginTop: 0 }}>
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={`Chat with owners in ${DEST_THEME[worldDest]?.label ?? worldDest}...`}
                maxLength={320}
                disabled={sending}
              />
              <button type="submit" className="chat-send-btn" disabled={sending || !draft.trim()} aria-label="Send world message">
                ↑
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};
