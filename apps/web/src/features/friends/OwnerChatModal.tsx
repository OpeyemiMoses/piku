import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getModalPortalRoot } from '../../shared/lib/portal-root.ts';
import { apiFetch } from '../../shared/lib/api-client.ts';
import { ModalSelect } from '../../shared/components/ModalSelect.tsx';
import { ChatBubbleIcon, CoinValue, SwapIcon } from '../../shared/components/UiIcons.tsx';
import { getItemThumbnailUrl } from '../../shared/lib/item-icons.ts';
import { DEST_THEME } from '../stage/models.constants.ts';
import { pikuSfx } from '../../shared/lib/audio-engine.ts';
import { TradeOfferModal, type TradeTargetOption } from './TradeOfferModal.tsx';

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
  companionId?: string | null;
  ownerName: string;
  petName: string;
  petHandle: string;
  isOnline?: boolean;
  isFriend?: boolean;
}

export interface ChatTradeOffer {
  id: string;
  fromCompanionId: string;
  fromCompanionName?: string;
  toCompanionId: string;
  toCompanionName?: string;
  offerItemDefId: string | null;
  offerCoins: number;
  requestItemDefId: string;
  note: string | null;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'CANCELLED';
  createdAt: string;
}

export interface OwnerChatModalProps {
  token: string;
  myCompanionId?: string | null;
  initialOtherUser?: OwnerChatContact | null;
  initialMode?: 'dm' | 'world';
  currentDestination: string;
  contacts: OwnerChatContact[];
  starCoins?: number;
  inventoryItems?: any[];
  inventoryCatalogue?: Record<string, any>;
  trades?: ChatTradeOffer[];
  busy?: boolean;
  onCreateTrade?: (payload: {
    targetCompanionId: string;
    offerItemDefId: string | null;
    offerCoins: number;
    requestItemDefId: string;
    note?: string;
  }) => Promise<boolean>;
  onRespondTrade?: (tradeId: string, action: 'accept' | 'decline' | 'cancel') => Promise<void>;
  onClose?: () => void;
  onUnreadChange?: (unread: number) => void;
  embedded?: boolean;
}

export const OwnerChatModal: React.FC<OwnerChatModalProps> = ({
  token,
  myCompanionId,
  initialOtherUser,
  initialMode = 'dm',
  currentDestination,
  contacts,
  starCoins = 0,
  inventoryItems = [],
  inventoryCatalogue = {},
  trades: externalTrades = [],
  busy = false,
  onCreateTrade,
  onRespondTrade,
  onClose,
  onUnreadChange,
  embedded = false,
}) => {
  const [mode, setMode] = useState<'dm' | 'world'>(initialMode);
  const [threads, setThreads] = useState<OwnerChatThread[]>([]);
  const [activeUser, setActiveUser] = useState<OwnerChatContact | null>(initialOtherUser ?? null);
  const [dmMessages, setDmMessages] = useState<OwnerDirectMessage[]>([]);
  const [worldDest, setWorldDest] = useState<string>(
    currentDestination && currentDestination !== 'home' ? currentDestination : 'park',
  );
  const [worldMessages, setWorldMessages] = useState<WorldChatMessage[]>([]);
  const [liveTrades, setLiveTrades] = useState<ChatTradeOffer[]>(externalTrades);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (initialOtherUser) {
      setActiveUser(initialOtherUser);
    }
  }, [initialOtherUser?.userId]);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);
  const [respondingTradeId, setRespondingTradeId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [chatTradeModal, setChatTradeModal] = useState<{
    target: { companionId: string; companionName: string; ownerUserId?: string } | null;
    candidates?: TradeTargetOption[];
    initialNote?: string;
  } | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setLiveTrades(externalTrades);
  }, [externalTrades]);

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

  const loadTrades = useCallback(async () => {
    try {
      const res: any = await apiFetch('/api/social/trades', { token });
      if (Array.isArray(res?.trades)) {
        setLiveTrades(res.trades);
      }
    } catch {
      // silent poll
    }
  }, [token]);

  const loadDm = useCallback(
    async (otherUserId: string) => {
      try {
        const res: any = await apiFetch(`/api/owners/chat/${encodeURIComponent(otherUserId)}`, { token });
        setDmMessages(Array.isArray(res?.messages) ? res.messages : []);
        void loadThreads();
        void loadTrades();
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Could not load chat');
      }
    },
    [token, loadThreads, loadTrades],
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
    void loadTrades();
  }, [loadThreads, loadTrades]);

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
      if (e.key === 'Escape' && !chatTradeModal && !embedded) onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, chatTradeModal]);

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

  const mergedContacts = useMemo(() => {
    const map = new Map<string, OwnerChatContact & { lastBody?: string; lastAt?: string; unreadCount?: number }>();
    for (const c of contacts) {
      map.set(c.userId, { ...c });
    }
    if (initialOtherUser) {
      const existing = map.get(initialOtherUser.userId);
      if (existing) {
        if (!existing.companionId && initialOtherUser.companionId) existing.companionId = initialOtherUser.companionId;
        if (initialOtherUser.isOnline !== undefined) existing.isOnline = initialOtherUser.isOnline;
      } else {
        map.set(initialOtherUser.userId, { ...initialOtherUser, isFriend: Boolean(initialOtherUser.isFriend) });
      }
    }
    for (const t of threads) {
      const existing = map.get(t.otherUserId);
      if (existing) {
        existing.lastBody = t.lastBody;
        existing.lastAt = t.lastAt;
        existing.unreadCount = t.unreadCount;
        if (!existing.companionId && t.otherCompanionId) existing.companionId = t.otherCompanionId;
      } else {
        map.set(t.otherUserId, {
          userId: t.otherUserId,
          companionId: t.otherCompanionId ?? null,
          ownerName: t.otherOwnerName,
          petName: t.otherPetName,
          petHandle: t.otherPetHandle,
          lastBody: t.lastBody,
          lastAt: t.lastAt,
          unreadCount: t.unreadCount,
          isFriend: false,
        });
      }
    }
    const list = [...map.values()];
    list.sort((a, b) => {
      const uDiff = (b.unreadCount ?? 0) - (a.unreadCount ?? 0);
      if (uDiff !== 0) return uDiff;
      const tA = a.lastAt ? new Date(a.lastAt).getTime() : 0;
      const tB = b.lastAt ? new Date(b.lastAt).getTime() : 0;
      if (tA !== tB) return tB - tA;
      return Number(Boolean(b.isOnline)) - Number(Boolean(a.isOnline));
    });
    return list;
  }, [threads, contacts, initialOtherUser]);

  const friendContacts = useMemo(() => mergedContacts.filter((c) => c.isFriend), [mergedContacts]);
  const otherChatContacts = useMemo(() => mergedContacts.filter((c) => !c.isFriend), [mergedContacts]);

  const resolvedActiveUser = useMemo(() => {
    if (!activeUser) return null;
    const match = mergedContacts.find((c) => c.userId === activeUser.userId);
    if (!match) return activeUser;
    return {
      ...activeUser,
      companionId: activeUser.companionId ?? match.companionId ?? null,
      isOnline: activeUser.isOnline ?? match.isOnline,
    };
  }, [activeUser, mergedContacts]);

  const worldTradeCandidates = useMemo<TradeTargetOption[]>(() => {
    const map = new Map<string, TradeTargetOption>();
    for (const m of worldMessages) {
      if (m.isMine || !m.senderCompanionId || m.senderCompanionId === myCompanionId) continue;
      map.set(m.senderCompanionId, {
        companionId: m.senderCompanionId,
        companionName: m.senderPetName,
        ownerName: m.senderOwnerName,
        petHandle: m.senderPetName,
        isOnline: true,
      });
    }
    for (const c of mergedContacts) {
      if (!c.companionId || c.companionId === myCompanionId) continue;
      if (!map.has(c.companionId)) {
        map.set(c.companionId, {
          companionId: c.companionId,
          companionName: c.petName,
          ownerName: c.ownerName,
          petHandle: c.petHandle,
          isOnline: c.isOnline,
        });
      }
    }
    return [...map.values()];
  }, [worldMessages, mergedContacts, myCompanionId]);

  const activeThreadPendingTrades = useMemo(() => {
    const peerCompId = resolvedActiveUser?.companionId;
    if (!peerCompId) return [];
    return liveTrades.filter(
      (t) =>
        t.status === 'PENDING' &&
        (t.fromCompanionId === peerCompId || t.toCompanionId === peerCompId),
    );
  }, [liveTrades, resolvedActiveUser?.companionId]);

  const openTradeFromChat = useCallback(
    (argText = '') => {
      if (!onCreateTrade) {
        setErrorMsg('Trading is currently unavailable.');
        return;
      }
      setErrorMsg(null);
      const trimmedArg = argText.trim();

      if (mode === 'dm') {
        if (!resolvedActiveUser) {
          setErrorMsg('Select a conversation first, then type /trade.');
          return;
        }
        if (!resolvedActiveUser.companionId) {
          setErrorMsg(`${resolvedActiveUser.ownerName} has not hatched a companion to trade with yet.`);
          return;
        }
        pikuSfx.tap();
        setDraft('');
        setChatTradeModal({
          target: {
            companionId: resolvedActiveUser.companionId,
            companionName: resolvedActiveUser.petName,
            ownerUserId: resolvedActiveUser.userId,
          },
          initialNote: trimmedArg.slice(0, 140),
        });
        return;
      }

      // World Chat mode: match optional /trade <player> argument or show player picker
      if (worldTradeCandidates.length === 0) {
        setErrorMsg('No other players found to trade with yet. Add a friend or wait for someone to join this channel.');
        return;
      }
      if (trimmedArg) {
        const needle = trimmedArg.replace(/^@/, '').toLowerCase();
        const exact = worldTradeCandidates.find(
          (c) =>
            c.companionName.toLowerCase() === needle ||
            (c.ownerName && c.ownerName.toLowerCase() === needle) ||
            (c.petHandle && c.petHandle.replace(/^@/, '').toLowerCase() === needle),
        );
        const partial =
          exact ??
          worldTradeCandidates.find(
            (c) =>
              c.companionName.toLowerCase().includes(needle) ||
              (c.ownerName && c.ownerName.toLowerCase().includes(needle)) ||
              (c.petHandle && c.petHandle.toLowerCase().includes(needle)),
          );
        if (partial) {
          pikuSfx.tap();
          setDraft('');
          setChatTradeModal({
            target: { companionId: partial.companionId, companionName: partial.companionName },
          });
          return;
        }
      }
      pikuSfx.tap();
      setDraft('');
      setChatTradeModal({
        target: null,
        candidates: worldTradeCandidates,
      });
    },
    [mode, resolvedActiveUser, worldTradeCandidates, onCreateTrade],
  );

  const slashQuery = draft.trimStart().startsWith('/') ? draft.trimStart().toLowerCase() : null;
  const showSlashSuggestions =
    Boolean(onCreateTrade) &&
    slashQuery !== null &&
    ('/trade'.startsWith(slashQuery.split(/\s+/)[0] || '/') || slashQuery.startsWith('/trade'));

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Tab' && showSlashSuggestions) {
      e.preventDefault();
      setDraft('/trade ');
      pikuSfx.tap();
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;

    // Intercept /trade slash command right inside chat
    const tradeMatch = text.match(/^\/trade(?:\s+(.*))?$/i);
    if (tradeMatch) {
      openTradeFromChat(tradeMatch[1] ?? '');
      return;
    }

    setSending(true);
    setErrorMsg(null);
    try {
      if (mode === 'dm') {
        if (!resolvedActiveUser) return;
        const res: any = await apiFetch(`/api/owners/chat/${encodeURIComponent(resolvedActiveUser.userId)}`, {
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

  const handleChatTradeSubmit = async (payload: {
    targetCompanionId: string;
    offerItemDefId: string | null;
    offerCoins: number;
    requestItemDefId: string;
    note?: string;
  }) => {
    if (!onCreateTrade) return;
    const ok = await onCreateTrade(payload);
    if (!ok) return;

    const targetOwnerUserId =
      chatTradeModal?.target?.ownerUserId ??
      mergedContacts.find((c) => c.companionId === payload.targetCompanionId)?.userId ??
      worldMessages.find((m) => m.senderCompanionId === payload.targetCompanionId)?.senderUserId;

    setChatTradeModal(null);
    void loadTrades();

    // Post a clean trade notice into the DM thread so both owners see the offer in chat history
    if (targetOwnerUserId) {
      const offerParts: string[] = [];
      if (payload.offerItemDefId) {
        offerParts.push(inventoryCatalogue[payload.offerItemDefId]?.name ?? payload.offerItemDefId);
      }
      if (payload.offerCoins > 0) {
        offerParts.push(`${payload.offerCoins} Star Coins`);
      }
      const reqName = inventoryCatalogue[payload.requestItemDefId]?.name ?? payload.requestItemDefId;
      const summary = `[Trade Offer] Offering ${offerParts.join(' + ')} for ${reqName}${
        payload.note ? ` ("${payload.note}")` : ''
      }. Use the trade card in chat to accept or decline!`;
      try {
        const res: any = await apiFetch(`/api/owners/chat/${encodeURIComponent(targetOwnerUserId)}`, {
          method: 'POST',
          token,
          body: { body: summary },
        });
        if (mode === 'dm' && resolvedActiveUser?.userId === targetOwnerUserId && res?.message) {
          setDmMessages((prev) => [...prev, res.message]);
        }
        void loadThreads();
      } catch {
        // Trade already created cleanly; ignore optional chat echo error
      }
    }
  };

  const handleChatTradeRespond = async (trade: ChatTradeOffer, action: 'accept' | 'decline' | 'cancel') => {
    if (!onRespondTrade || respondingTradeId) return;
    setRespondingTradeId(trade.id);
    try {
      await onRespondTrade(trade.id, action);
      await loadTrades();
      if (mode === 'dm' && resolvedActiveUser) {
        const reqName = inventoryCatalogue[trade.requestItemDefId]?.name ?? trade.requestItemDefId;
        const statusMsg =
          action === 'accept'
            ? `[Trade Accepted] Completed trade for ${reqName}!`
            : action === 'decline'
              ? `[Trade Declined] Passed on the trade offer for ${reqName}.`
              : `[Trade Cancelled] Withdrew the trade offer for ${reqName}.`;
        try {
          const res: any = await apiFetch(`/api/owners/chat/${encodeURIComponent(resolvedActiveUser.userId)}`, {
            method: 'POST',
            token,
            body: { body: statusMsg },
          });
          if (res?.message) {
            setDmMessages((prev) => [...prev, res.message]);
          }
          void loadThreads();
        } catch {
          // ignore echo errors
        }
      }
    } finally {
      setRespondingTradeId(null);
    }
  };

  const renderSlashPopover = (contextLabel: string) =>
    showSlashSuggestions ? (
      <div
        style={{
          marginBottom: 6,
          padding: 6,
          borderRadius: 14,
          background: '#f8fafc',
          border: '1px solid rgba(17,17,20,0.1)',
          boxShadow: '0 8px 24px rgba(15, 23, 42, 0.08)',
        }}
      >
        <div
          style={{
            fontSize: 10,
            fontWeight: 800,
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            color: '#64748b',
            padding: '2px 8px 4px',
          }}
        >
          Chat Commands
        </div>
        <button
          type="button"
          onClick={() => openTradeFromChat(draft.replace(/^\/trade\s*/i, ''))}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '8px 10px',
            borderRadius: 10,
            border: 'none',
            background: '#ffffff',
            cursor: 'pointer',
            textAlign: 'left',
            boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              style={{
                width: 28,
                height: 28,
                borderRadius: 9,
                background: '#111114',
                color: '#ffffff',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <SwapIcon size={14} />
            </span>
            <span>
              <div style={{ fontSize: 12.5, fontWeight: 900, color: '#111114' }}>/trade</div>
              <div style={{ fontSize: 11, color: '#4b5563', fontWeight: 600 }}>{contextLabel}</div>
            </span>
          </span>
          <span
            style={{
              fontSize: 10.5,
              fontWeight: 800,
              color: '#111114',
              background: '#eef2f6',
              padding: '3px 8px',
              borderRadius: 999,
            }}
          >
            Enter
          </span>
        </button>
      </div>
    ) : null;

  const chatCardContent = (
    <div
      className={`modal-card owner-chat-card ${embedded ? 'embedded-page' : ''}`}
      onClick={embedded ? undefined : (e) => e.stopPropagation()}
      style={
        embedded
          ? {
              width: '100%',
              maxWidth: '100%',
              height: 'min(74dvh, 720px)',
              minHeight: 480,
              maxHeight: 'none',
              boxShadow: '0 2px 14px rgba(17, 17, 20, 0.05)',
              border: '1px solid var(--line)',
            }
          : undefined
      }
    >
      {/* Header */}
      <div className="owner-chat-header">
        <div>
          <div className="section-kicker">Friends &amp; People</div>
          <h2 className="section-heading" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 7 }}>
            <ChatBubbleIcon size={19} />
            <span>Chat</span>
          </h2>
        </div>
        <div className="owner-chat-header-controls">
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
          {!embedded && onClose && (
            <button type="button" className="icon-circle" onClick={onClose} aria-label="Close chat">
              ✕
            </button>
          )}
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
          <div className="owner-chat-body">
            {/* Thread / Contact List */}
            <div className={`owner-chat-sidebar ${resolvedActiveUser ? 'has-active' : ''}`}>
              {mergedContacts.length === 0 ? (
                <div style={{ fontSize: 12.5, color: 'var(--muted)', padding: '14px 4px', lineHeight: 1.5 }}>
                  No conversations yet. Add a friend or open a chat with someone from the Friends tab to message them directly here!
                </div>
              ) : (
                <>
                  {friendContacts.length > 0 && (
                    <>
                      <div
                        style={{
                          fontSize: 11,
                          fontWeight: 800,
                          color: 'var(--muted)',
                          textTransform: 'uppercase',
                          letterSpacing: '0.05em',
                          marginBottom: 2,
                        }}
                      >
                        Friends ({friendContacts.length})
                      </div>
                      {friendContacts.map((c) => {
                        const selected = resolvedActiveUser?.userId === c.userId;
                        return (
                          <button
                            key={c.userId}
                            type="button"
                            onClick={() => {
                              pikuSfx.tap();
                              setErrorMsg(null);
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
                            <div style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 700 }}>{c.petName} ({c.petHandle})</div>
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
                      })}
                    </>
                  )}

                  {otherChatContacts.length > 0 && (
                    <>
                      <div
                        style={{
                          fontSize: 11,
                          fontWeight: 800,
                          color: 'var(--muted)',
                          textTransform: 'uppercase',
                          letterSpacing: '0.05em',
                          marginTop: friendContacts.length > 0 ? 10 : 0,
                          paddingTop: friendContacts.length > 0 ? 10 : 0,
                          borderTop: friendContacts.length > 0 ? '1px solid rgba(17,17,20,0.08)' : 'none',
                          marginBottom: 2,
                        }}
                      >
                        Other Chats ({otherChatContacts.length})
                      </div>
                      {otherChatContacts.map((c) => {
                        const selected = resolvedActiveUser?.userId === c.userId;
                        return (
                          <button
                            key={c.userId}
                            type="button"
                            onClick={() => {
                              pikuSfx.tap();
                              setErrorMsg(null);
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
                            <div style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 700 }}>{c.petName} ({c.petHandle})</div>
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
                      })}
                    </>
                  )}
                </>
              )}
            </div>

            {/* Active DM Thread */}
            {resolvedActiveUser && (
              <div className="owner-chat-thread">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                    paddingBottom: 8,
                    marginBottom: 8,
                    borderBottom: '1px solid rgba(17,17,20,0.08)',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 900 }}>{resolvedActiveUser.ownerName}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                      Caretaker of {resolvedActiveUser.petHandle} {resolvedActiveUser.isOnline ? '· Online now' : ''}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                    {onCreateTrade && resolvedActiveUser.companionId && (
                      <button
                        type="button"
                        className="btn-black"
                        style={{
                          padding: '6px 11px',
                          fontSize: 11.5,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                        }}
                        title="Open Trade Modal (or type /trade in chat)"
                        onClick={() => openTradeFromChat()}
                      >
                        <SwapIcon size={13} />
                        <span>Trade</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-mist"
                      style={{ padding: '6px 10px', fontSize: 11.5 }}
                      onClick={() => setActiveUser(null)}
                    >
                      All Chats
                    </button>
                  </div>
                </div>

                {/* Live Pending Trade Cards right inside the DM thread */}
                {activeThreadPendingTrades.length > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                      marginBottom: 8,
                      maxHeight: 150,
                      overflowY: 'auto',
                    }}
                  >
                    {activeThreadPendingTrades.map((tr) => {
                      const isIncoming = myCompanionId ? tr.toCompanionId === myCompanionId : tr.fromCompanionId === resolvedActiveUser.companionId;
                      const offerItemName = tr.offerItemDefId
                        ? inventoryCatalogue[tr.offerItemDefId]?.name ?? tr.offerItemDefId
                        : null;
                      const reqItemName = inventoryCatalogue[tr.requestItemDefId]?.name ?? tr.requestItemDefId;
                      const isUpdating = respondingTradeId === tr.id || busy;
                      return (
                        <div
                          key={tr.id}
                          style={{
                            padding: '9px 11px',
                            borderRadius: 14,
                            background: isIncoming ? '#f0fdf4' : '#f8fafc',
                            border: isIncoming ? '1px solid #bbf7d0' : '1px solid rgba(17,17,20,0.1)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 6,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 900, color: '#111114' }}>
                              <SwapIcon size={13} />
                              <span>{isIncoming ? `Incoming Trade from ${resolvedActiveUser.petName}` : `Pending Trade to ${resolvedActiveUser.petName}`}</span>
                            </div>
                            <span
                              style={{
                                fontSize: 10,
                                fontWeight: 800,
                                padding: '2px 7px',
                                borderRadius: 999,
                                background: isIncoming ? '#dcfce7' : '#e2e8f0',
                                color: isIncoming ? '#166534' : '#334155',
                              }}
                            >
                              Pending
                            </span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6, fontSize: 12, color: '#1f2937' }}>
                            <span style={{ fontWeight: 700, color: '#64748b' }}>Offers:</span>
                            {tr.offerItemDefId && (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 800 }}>
                                <img
                                  src={getItemThumbnailUrl(tr.offerItemDefId)}
                                  alt=""
                                  style={{ width: 18, height: 18, borderRadius: 5, objectFit: 'cover' }}
                                />
                                {offerItemName}
                              </span>
                            )}
                            {tr.offerCoins > 0 && <CoinValue amount={tr.offerCoins} size={12} />}
                            <span style={{ color: '#94a3b8', fontWeight: 800 }}>for</span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 800 }}>
                              <img
                                src={getItemThumbnailUrl(tr.requestItemDefId)}
                                alt=""
                                style={{ width: 18, height: 18, borderRadius: 5, objectFit: 'cover' }}
                              />
                              {reqItemName}
                            </span>
                          </div>
                          {tr.note && (
                            <div style={{ fontSize: 11.5, color: '#4b5563', fontStyle: 'italic' }}>
                              "{tr.note}"
                            </div>
                          )}
                          {onRespondTrade && (
                            <div style={{ display: 'flex', gap: 6 }}>
                              {isIncoming ? (
                                <>
                                  <button
                                    type="button"
                                    className="btn-black"
                                    style={{ padding: '5px 10px', fontSize: 11.5 }}
                                    disabled={isUpdating}
                                    onClick={() => void handleChatTradeRespond(tr, 'accept')}
                                  >
                                    Accept Trade
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-mist"
                                    style={{ padding: '5px 10px', fontSize: 11.5 }}
                                    disabled={isUpdating}
                                    onClick={() => void handleChatTradeRespond(tr, 'decline')}
                                  >
                                    Decline
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  className="btn-mist"
                                  style={{ padding: '5px 10px', fontSize: 11.5 }}
                                  disabled={isUpdating}
                                  onClick={() => void handleChatTradeRespond(tr, 'cancel')}
                                >
                                  Cancel Offer
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <div
                  ref={scrollRef}
                  style={{
                    flex: 1,
                    overflowY: 'auto',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    paddingRight: 4,
                    marginBottom: 8,
                  }}
                >
                  {dmMessages.length === 0 ? (
                    <div style={{ margin: 'auto', textAlign: 'center', fontSize: 12.5, color: 'var(--muted)', maxWidth: 320, lineHeight: 1.5 }}>
                      Say hello to {resolvedActiveUser.ownerName}! Type <strong>/trade</strong> anytime to open the trade modal together.
                    </div>
                  ) : (
                    dmMessages.map((m) => {
                      const isTradeNotice = m.body.startsWith('[Trade ');
                      return (
                        <div
                          key={m.id}
                          style={{
                            alignSelf: m.isMine ? 'flex-end' : 'flex-start',
                            maxWidth: '82%',
                            padding: '9px 12px',
                            borderRadius: 16,
                            background: isTradeNotice
                              ? m.isMine
                                ? '#1e293b'
                                : '#eff6ff'
                              : m.isMine
                                ? '#111114'
                                : '#f3f4f6',
                            color: m.isMine ? '#ffffff' : '#111114',
                            border: isTradeNotice && !m.isMine ? '1px solid #bfdbfe' : 'none',
                            fontSize: 13,
                            lineHeight: 1.4,
                          }}
                        >
                          <div style={{ fontSize: 10, fontWeight: 800, opacity: 0.65, marginBottom: 2 }}>
                            {m.isMine ? 'You' : m.senderName}
                          </div>
                          <div>{m.body}</div>
                        </div>
                      );
                    })
                  )}
                </div>

                {renderSlashPopover(`Propose a trade with ${resolvedActiveUser.ownerName} (${resolvedActiveUser.petName})`)}

                <form onSubmit={handleSend} className="chat-composer" style={{ marginTop: 0 }}>
                  <input
                    ref={inputRef}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={handleComposerKeyDown}
                    placeholder={`Message ${resolvedActiveUser.ownerName}... or type /trade`}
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
              {onCreateTrade && (
                <button
                  type="button"
                  className="btn-mist"
                  style={{
                    padding: '9px 12px',
                    fontSize: 12,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    whiteSpace: 'nowrap',
                  }}
                  title="Open Trade Modal (or type /trade)"
                  onClick={() => openTradeFromChat()}
                >
                  <SwapIcon size={14} />
                  <span>/trade</span>
                </button>
              )}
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
                marginBottom: 8,
              }}
            >
              {worldMessages.length === 0 ? (
                <div style={{ margin: 'auto', textAlign: 'center', fontSize: 12.5, color: 'var(--muted)', maxWidth: 340, lineHeight: 1.5 }}>
                  No messages in {DEST_THEME[worldDest]?.label ?? worldDest} yet. Say hi to other owners exploring here, or type <strong>/trade</strong> to swap items!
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
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        marginBottom: 2,
                      }}
                    >
                      <span style={{ fontSize: 10.5, fontWeight: 800, opacity: 0.72 }}>
                        {m.senderOwnerName} ({m.senderPetName})
                      </span>
                      {!m.isMine && onCreateTrade && m.senderCompanionId && (
                        <button
                          type="button"
                          onClick={() => {
                            pikuSfx.tap();
                            setChatTradeModal({
                              target: {
                                companionId: m.senderCompanionId,
                                companionName: m.senderPetName,
                                ownerUserId: m.senderUserId,
                              },
                            });
                          }}
                          style={{
                            border: 'none',
                            borderRadius: 999,
                            padding: '2px 7px',
                            background: '#ffffff',
                            color: '#111114',
                            fontSize: 10,
                            fontWeight: 800,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 3,
                            boxShadow: '0 1px 2px rgba(0,0,0,0.08)',
                          }}
                        >
                          <SwapIcon size={10} />
                          <span>Trade</span>
                        </button>
                      )}
                    </div>
                    <div>{m.body}</div>
                  </div>
                ))
              )}
            </div>

            {renderSlashPopover('Open Trade Modal (type /trade Name or pick a player)')}

            <form onSubmit={handleSend} className="chat-composer" style={{ marginTop: 0 }}>
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={handleComposerKeyDown}
                placeholder={`Chat in ${DEST_THEME[worldDest]?.label ?? worldDest}... or type /trade`}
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
  );

  const modalNode = embedded ? (
    chatCardContent
  ) : (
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
      {chatCardContent}
    </div>
  );

  const tradeOverlayNode =
    chatTradeModal && onCreateTrade ? (
      <TradeOfferModal
        target={
          chatTradeModal.target
            ? {
                companionId: chatTradeModal.target.companionId,
                companionName: chatTradeModal.target.companionName,
              }
            : null
        }
        availableTargets={chatTradeModal.candidates}
        initialNote={chatTradeModal.initialNote}
        starCoins={starCoins}
        inventoryItems={inventoryItems}
        inventoryCatalogue={inventoryCatalogue}
        busy={busy}
        onClose={() => setChatTradeModal(null)}
        onSubmitTrade={(payload) => void handleChatTradeSubmit(payload)}
      />
    ) : null;

  return (
    <>
      {embedded ? (
        chatCardContent
      ) : typeof document !== 'undefined' ? (
        createPortal(modalNode, getModalPortalRoot())
      ) : (
        modalNode
      )}
      {tradeOverlayNode}
    </>
  );
};
