import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { PartnerPlaceSpec } from '../lib/partnerWorlds.ts';
import {
  playModeledCompanionSpeech,
  startMicRecorder,
  stopCompanionSpeech,
  type ActiveVoiceRecorder,
  type SpeakResponsePayload,
} from '../lib/petVoice.ts';

interface FriendOption {
  companionId: string;
  companionName: string;
}

interface PartnerPlaceModalProps {
  place: PartnerPlaceSpec;
  companionName: string;
  speciesSlug: string;
  caretakerEmail?: string;
  latestDiaryBody?: string;
  latestDiaryTitle?: string;
  friends: FriendOption[];
  visitedDestinations: string[];
  ownedLogoAlready: boolean;
  ownedKeepsakeAlready: boolean;
  firstVisitAward: { id: string; name: string; earnedCoins: number } | null;
  apiFetch: <T = any>(path: string, options?: { method?: string; body?: unknown; token?: string | null }) => Promise<T>;
  onInventoryUpdated: () => Promise<void> | void;
  onClose: () => void;
}

const WORLD_STAMP_LIST: Array<{ id: string; name: string; icon: string }> = [
  { id: 'park', name: 'Sunbeam Park', icon: '🌻' },
  { id: 'forest', name: 'Mosslight Forest', icon: '🌲' },
  { id: 'marketplace', name: 'Bramble Market', icon: '🧺' },
  { id: 'arcade', name: 'Starlight Arcade', icon: '🕹️' },
  { id: 'city', name: 'Lantern Plaza', icon: '🏮' },
  { id: 'beach', name: 'Tideglass Beach', icon: '🐚' },
  { id: 'cafe', name: 'Whisker Cafe', icon: '☕' },
];

export const PartnerPlaceModal: React.FC<PartnerPlaceModalProps> = ({
  place,
  companionName,
  speciesSlug,
  caretakerEmail,
  latestDiaryBody,
  latestDiaryTitle,
  friends,
  visitedDestinations,
  ownedLogoAlready,
  ownedKeepsakeAlready,
  firstVisitAward,
  apiFetch,
  onInventoryUpdated,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'visit' | 'stories'>('visit');
  const [selectedStoryIdx, setSelectedStoryIdx] = useState(0);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Box Post Office state
  const [postcardRecipient, setPostcardRecipient] = useState<string>(friends[0]?.companionName ?? 'Village Pen-Pal');
  const [postcardRecipientId, setPostcardRecipientId] = useState<string | undefined>(friends[0]?.companionId);
  const [postcardMsg, setPostcardMsg] = useState(
    `Wish you were here in Bramble Market! I stopped by the blue Box Post Office and thought of you.`,
  );
  const [mailboxReplies, setMailboxReplies] = useState<Array<{ fileName: string; reaction: string }>>([]);

  // Pinecone Wishing Library state
  const [memoryQuery, setMemoryQuery] = useState('');
  const [recalledMemories, setRecalledMemories] = useState<
    Array<{ summary: string; category: string; emotionalContext: string; score: number }>
  >([]);
  const [lifeChapters, setLifeChapters] = useState<Array<{ title: string; detail: string }>>([]);
  const [memoriesLoaded, setMemoriesLoaded] = useState(false);

  // Deepgram Starlight Radio state
  const [broadcastText, setBroadcastText] = useState(
    latestDiaryBody
      ? latestDiaryBody.slice(0, 220)
      : `Hello Starlight Village! This is ${companionName} coming to you live from Starlight Arcade. Hope everyone is having the coziest day ever!`,
  );
  const [onAirPlaying, setOnAirPlaying] = useState(false);
  const [recordingCallIn, setRecordingCallIn] = useState(false);
  const [callInTranscript, setCallInTranscript] = useState<string | null>(null);
  const [petRadioReply, setPetRadioReply] = useState<string | null>(null);
  const recorderRef = useRef<ActiveVoiceRecorder | null>(null);

  // Fly.io Skyport state
  const [skyStatus, setSkyStatus] = useState<{
    memoriesCount: number;
    homeState: string;
    moodLabel: string;
  } | null>(null);

  // WorkOS Sanctuary Gatehouse state
  const [passportSealed, setPassportSealed] = useState(false);
  const [sealSummary, setSealSummary] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopCompanionSpeech();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      stopCompanionSpeech();
    };
  }, [onClose]);

  // Load initial cozy data for Pinecone Library or Fly.io Skyport on open
  useEffect(() => {
    let cancelled = false;
    if (place.id === 'pinecone_library') {
      void apiFetch<any>('/api/memories/brain/status')
        .then((res) => {
          if (cancelled) return;
          const patterns = Array.isArray(res?.status?.patterns) ? res.status.patterns : [];
          setLifeChapters(
            patterns.slice(0, 4).map((p: any) => ({
              title: String(p.title ?? 'Cozy Chapter'),
              detail: String(p.description ?? ''),
            })),
          );
        })
        .catch(() => {});
    } else if (place.id === 'flyio_skyport') {
      void apiFetch<any>('/api/memories/brain/status')
        .then((res) => {
          if (cancelled) return;
          setSkyStatus({
            memoriesCount: Number(res?.status?.totalMemories ?? 0),
            homeState: 'Cozy & Awake in the Clouds',
            moodLabel: 'Clear Skies Above Sanctuary',
          });
        })
        .catch(() => {
          if (!cancelled) {
            setSkyStatus({
              memoriesCount: 0,
              homeState: 'Cozy & Awake in the Clouds',
              moodLabel: 'Clear Skies Above Sanctuary',
            });
          }
        });
    }
    return () => {
      cancelled = true;
    };
  }, [place.id, apiFetch]);

  // ---- BOX POST OFFICE ACTIONS (Strictly Pet-First!) ----
  const handleSendPostcard = async () => {
    if (!postcardMsg.trim()) return;
    setBusy(true);
    setStatusNote(null);
    try {
      const res = await apiFetch<any>('/api/world/partner-postcard', {
        method: 'POST',
        body: {
          recipientCompanionId: postcardRecipientId,
          recipientName: postcardRecipient,
          message: postcardMsg.trim(),
          destinationId: place.destinationId,
        },
      });
      setStatusNote(
        res.syncedToBox
          ? `${companionName} stamped and mailed a postcard to ${res.recipientName}, safely archived in Box!`
          : `${companionName} stamped and mailed a postcard to ${res.recipientName}!`,
      );
      await onInventoryUpdated();
    } catch (err: any) {
      setStatusNote(err?.message ?? 'Could not mail postcard right now.');
    } finally {
      setBusy(false);
    }
  };

  const handlePackScrapbookHome = async () => {
    setBusy(true);
    setStatusNote(null);
    try {
      const res = await apiFetch<any>('/api/vault/box/sync', { method: 'POST', body: {} });
      const total = Number(res?.archivedDiaries ?? 0) + Number(res?.archivedPhotos ?? 0);
      setStatusNote(
        total > 0
          ? `${companionName} wrapped ${res.archivedDiaries} diary pages and ${res.archivedPhotos} Polaroids into a keepsake parcel for your Box folder!`
          : `${companionName} checked the scrapbook parcel: everything is already safely tucked away in your Box folder!`,
      );
    } catch (err: any) {
      setStatusNote(err?.message ?? 'Could not pack keepsake parcel right now.');
    } finally {
      setBusy(false);
    }
  };

  const handleCheckIncomingMail = async () => {
    setBusy(true);
    setStatusNote(null);
    try {
      const res = await apiFetch<any>('/api/vault/box/check-mailbox', { method: 'POST', body: {} });
      const replies = Array.isArray(res?.replies) ? res.replies : [];
      if (replies.length > 0) {
        setMailboxReplies(replies.map((r: any) => ({ fileName: String(r.fileName), reaction: String(r.reaction) })));
        setStatusNote(`${companionName} found ${replies.length} note(s) from you at the counter and wrote right back!`);
      } else {
        setStatusNote(
          `${companionName} peeked inside the blue mailbox: no new notes waiting right now! Drop a note in your Box /Mailbox/ anytime.`,
        );
      }
    } catch (err: any) {
      setStatusNote(err?.message ?? 'Could not check mailbox right now.');
    } finally {
      setBusy(false);
    }
  };

  // ---- PINECONE WISHING LIBRARY ACTIONS ----
  const handleReminisce = async (queryText: string) => {
    const q = queryText.trim();
    if (!q) return;
    setMemoryQuery(q);
    setBusy(true);
    setStatusNote(null);
    try {
      const res = await apiFetch<any>('/api/memories/brain/search', {
        method: 'POST',
        body: { query: q, topK: 5 },
      });
      const hits = Array.isArray(res?.hits) ? res.hits : Array.isArray(res?.results) ? res.results : [];
      setRecalledMemories(
        hits.map((h: any) => ({
          summary: String(h.memory?.summary ?? h.summary ?? ''),
          category: String(h.memory?.category ?? h.category ?? 'memory'),
          emotionalContext: String(h.memory?.emotionalContext ?? h.emotionalContext ?? 'warm'),
          score: Number(h.score ?? 0),
        })),
      );
      setMemoriesLoaded(true);
      if (hits.length === 0) {
        setStatusNote(`${companionName} searched the glowing jars for "${q}", but we have not made that memory yet!`);
      }
    } catch (err: any) {
      setStatusNote(err?.message ?? 'Could not open the memory shelves right now.');
    } finally {
      setBusy(false);
    }
  };

  // ---- DEEPGRAM STARLIGHT RADIO ACTIONS ----
  const handleGoOnAir = async (textToSpeak: string) => {
    if (!textToSpeak.trim()) return;
    setBusy(true);
    setOnAirPlaying(true);
    setStatusNote(null);
    try {
      const res = await apiFetch<SpeakResponsePayload>('/api/voice/speak', {
        method: 'POST',
        body: {
          text: textToSpeak.trim(),
          speciesSlug,
          emotion: 'happy',
        },
      });
      setStatusNote(`ON AIR: ${companionName} is broadcasting live from Starlight Radio!`);
      await playModeledCompanionSpeech(res, textToSpeak.trim(), () => {
        setOnAirPlaying(false);
      });
    } catch (err: any) {
      setOnAirPlaying(false);
      setStatusNote(err?.message ?? 'Studio mic had a quick hiccup.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleCallInMic = async () => {
    if (recordingCallIn && recorderRef.current) {
      setRecordingCallIn(false);
      setBusy(true);
      setStatusNote('Listening to your call-in message...');
      try {
        const audio = await recorderRef.current.stop();
        recorderRef.current = null;
        if (!audio) {
          setStatusNote('The radio mic did not catch any audio. Try holding a moment longer!');
          setBusy(false);
          return;
        }
        const stt = await apiFetch<any>('/api/voice/transcribe', {
          method: 'POST',
          body: { audioBase64: audio.audioBase64, mimeType: audio.mimeType },
        });
        const spoken = String(stt?.transcript ?? '').trim();
        if (!spoken) {
          setStatusNote('The radio mic did not catch any words. Try speaking a bit closer!');
          setBusy(false);
          return;
        }
        setCallInTranscript(spoken);
        // Let the companion respond naturally and speak it back on air!
        const chatRes = await apiFetch<any>('/api/chat/messages', {
          method: 'POST',
          body: { content: `[Calling into Starlight Radio] ${spoken}` },
        });
        const replyText = String(
          chatRes?.reply?.content ??
            chatRes?.companionMessage?.content ??
            `Hey!! I just heard you call into Starlight Radio saying "${spoken}"! That made my ears perk right up!`,
        );
        setPetRadioReply(replyText);
        setStatusNote(`${companionName} heard your call-in live on air!`);
        setBusy(false);
        await handleGoOnAir(replyText);
      } catch (err: any) {
        setStatusNote(err?.message ?? 'Could not complete radio call-in.');
        setBusy(false);
      }
      return;
    }

    try {
      stopCompanionSpeech();
      const rec = await startMicRecorder();
      recorderRef.current = rec;
      setRecordingCallIn(true);
      setStatusNote('Recording live call-in... tap the mic button again when done!');
    } catch {
      setStatusNote('Microphone permission is needed to call into Starlight Radio.');
    }
  };

  // ---- WORKOS SANCTUARY GATEHOUSE ACTIONS ----
  const handleStampPassport = async () => {
    setBusy(true);
    setStatusNote(null);
    try {
      const res = await apiFetch<any>('/api/security/workos/verify-delegation', {
        method: 'POST',
        body: {},
      });
      setPassportSealed(true);
      const count = Math.max(1, visitedDestinations.length);
      const synced = res?.auditEvent?.status === 'synced_workos';
      setSealSummary(
        `Official Golden Seal embossed for ${companionName} (${count} world stamp${count === 1 ? '' : 's'} verified${synced ? ' with WorkOS' : ''}).`,
      );
      setStatusNote(`${companionName}'s Sanctuary Travel Passport has been officially stamped!`);
    } catch (err: any) {
      setStatusNote(err?.message ?? 'Could not stamp Travel Passport right now.');
    } finally {
      setBusy(false);
    }
  };

  const activeStory = place.stories[selectedStoryIdx] ?? place.stories[0];
  const visitedSet = new Set([...visitedDestinations, place.destinationId]);

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={place.placeName}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          stopCompanionSpeech();
          onClose();
        }
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(18, 22, 34, 0.56)',
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        overflowY: 'auto',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '780px',
          maxHeight: '90vh',
          background: '#FFFDFA',
          borderRadius: '26px',
          border: `2px solid ${place.accentBorder}`,
          boxShadow: '0 28px 70px rgba(15, 23, 42, 0.28)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '18px 22px',
            background: place.accentSoft,
            borderBottom: `1px solid ${place.accentBorder}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '14px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
            <img
              src={place.buildingIconUrl}
              alt={place.placeName}
              style={{
                width: '58px',
                height: '58px',
                borderRadius: '16px',
                background: '#FFFFFF',
                border: `1.5px solid ${place.accentBorder}`,
                objectFit: 'contain',
                padding: '4px',
                flexShrink: 0,
              }}
            />
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 800,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    color: place.accentColor,
                  }}
                >
                  {place.destinationLabel}
                </span>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    background: '#FFFFFF',
                    border: `1px solid ${place.accentBorder}`,
                    borderRadius: '999px',
                    padding: '3px 10px',
                  }}
                >
                  <img
                    src={place.officialLogoUrl}
                    alt={place.partnerName}
                    style={{ height: '16px', width: 'auto', objectFit: 'contain', display: 'block' }}
                  />
                </span>
              </div>
              <h2
                style={{
                  margin: '4px 0 0',
                  fontSize: '21px',
                  fontWeight: 800,
                  color: '#171A26',
                  lineHeight: 1.2,
                }}
              >
                {place.placeName}
              </h2>
              <div style={{ fontSize: '12.5px', color: '#4B5568', marginTop: '2px' }}>{place.tagline}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              stopCompanionSpeech();
              onClose();
            }}
            aria-label="Close"
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '50%',
              border: '1px solid rgba(23,26,38,0.12)',
              background: '#FFFFFF',
              color: '#171A26',
              fontSize: '18px',
              fontWeight: 700,
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            ✕
          </button>
        </div>

        {/* First-Visit Souvenir Gift Celebration */}
        {firstVisitAward && (
          <div
            style={{
              padding: '12px 22px',
              background: 'linear-gradient(90deg, #FFF7DC, #FFEDC2)',
              borderBottom: '1px solid #F2D28B',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
            }}
          >
            <img
              src={place.keepsakeIconUrl}
              alt={firstVisitAward.name}
              style={{ width: '40px', height: '40px', objectFit: 'contain' }}
            />
            <div style={{ fontSize: '13px', color: '#4A3408', fontWeight: 600 }}>
              <strong>First Visit Souvenir Unlocked!</strong> {companionName} received the{' '}
              <strong>{firstVisitAward.name}</strong> (+{firstVisitAward.earnedCoins} Star Coins). Inspect it in 3D inside
              your Collection or place it on your Home Display Pedestal!
            </div>
          </div>
        )}

        {/* Navigation Tabs + Collectible Status Pills */}
        <div
          style={{
            padding: '12px 22px',
            borderBottom: '1px solid #EFECE6',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            background: '#FFFFFF',
          }}
        >
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              onClick={() => setActiveTab('visit')}
              style={{
                padding: '8px 16px',
                borderRadius: '999px',
                border: activeTab === 'visit' ? `1.5px solid ${place.accentColor}` : '1px solid #DDD8CE',
                background: activeTab === 'visit' ? place.accentColor : '#FFFFFF',
                color: activeTab === 'visit' ? '#FFFFFF' : '#2C3140',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Visit with {companionName}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('stories')}
              style={{
                padding: '8px 16px',
                borderRadius: '999px',
                border: activeTab === 'stories' ? `1.5px solid ${place.accentColor}` : '1px solid #DDD8CE',
                background: activeTab === 'stories' ? place.accentColor : '#FFFFFF',
                color: activeTab === 'stories' ? '#FFFFFF' : '#2C3140',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {place.magazineTitle}
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11.5px', fontWeight: 700 }}>
            <span
              style={{
                padding: '4px 10px',
                borderRadius: '999px',
                background: ownedKeepsakeAlready || firstVisitAward ? '#E8FAEE' : '#F4F2EC',
                color: ownedKeepsakeAlready || firstVisitAward ? '#166534' : '#6B7280',
              }}
            >
              {ownedKeepsakeAlready || firstVisitAward ? '✓' : '○'} {place.keepsakeName}
            </span>
            <span
              style={{
                padding: '4px 10px',
                borderRadius: '999px',
                background: ownedLogoAlready ? '#E8FAEE' : '#F4F2EC',
                color: ownedLogoAlready ? '#166534' : '#6B7280',
              }}
            >
              {ownedLogoAlready ? '✓' : '○'} 3D {place.partnerName} Emblem
            </span>
          </div>
        </div>

        {/* Scrollable Body */}
        <div style={{ padding: '20px 22px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Pet Welcome Speech Bubble */}
          <div
            style={{
              padding: '13px 16px',
              borderRadius: '18px',
              background: '#F8F5EE',
              border: '1px solid #EAE3D5',
              fontSize: '13.5px',
              color: '#2B2F3C',
              lineHeight: 1.5,
            }}
          >
            <strong style={{ color: place.accentColor }}>{companionName}:</strong> "{place.petWelcomeLine}"
          </div>

          {statusNote && (
            <div
              style={{
                padding: '11px 14px',
                borderRadius: '14px',
                background: place.accentSoft,
                border: `1px solid ${place.accentBorder}`,
                color: '#171A26',
                fontSize: '13px',
                fontWeight: 600,
              }}
            >
              {statusNote}
            </div>
          )}

          {activeTab === 'visit' ? (
            <>
              {/* 1. BOX POST OFFICE */}
              {place.id === 'box_post' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div
                    style={{
                      padding: '16px',
                      borderRadius: '18px',
                      background: '#FFFFFF',
                      border: '1.5px solid #E5E7EB',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                    }}
                  >
                    <div style={{ fontSize: '15px', fontWeight: 800, color: '#171A26' }}>
                      Mail a Postcard to a Friend
                    </div>
                    <div style={{ fontSize: '12.5px', color: '#5A6275' }}>
                      {companionName} stamps a real postcard from Bramble Market and mails it to another pet (archived in Box).
                    </div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {friends.length > 0 ? (
                        friends.map((f) => (
                          <button
                            key={f.companionId}
                            type="button"
                            onClick={() => {
                              setPostcardRecipient(f.companionName);
                              setPostcardRecipientId(f.companionId);
                            }}
                            style={{
                              padding: '6px 12px',
                              borderRadius: '999px',
                              border:
                                postcardRecipient === f.companionName
                                  ? `1.5px solid ${place.accentColor}`
                                  : '1px solid #D8DCE6',
                              background: postcardRecipient === f.companionName ? place.accentSoft : '#FFFFFF',
                              color: '#171A26',
                              fontSize: '12.5px',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            To {f.companionName}
                          </button>
                        ))
                      ) : (
                        <span style={{ fontSize: '12.5px', color: '#64748B' }}>
                          Sending to: <strong>Village Pen-Pal</strong> (add friends in the Friends tab to mail them directly!)
                        </span>
                      )}
                    </div>
                    <textarea
                      value={postcardMsg}
                      onChange={(e) => setPostcardMsg(e.target.value)}
                      rows={3}
                      maxLength={350}
                      placeholder={`Write what ${companionName} wants to put on the postcard...`}
                      style={{
                        width: '100%',
                        boxSizing: 'border-box',
                        padding: '10px 12px',
                        borderRadius: '12px',
                        border: '1.5px solid #D8DCE6',
                        fontSize: '13.5px',
                        fontFamily: 'inherit',
                        resize: 'vertical',
                      }}
                    />
                    <div>
                      <button
                        type="button"
                        disabled={busy || !postcardMsg.trim()}
                        onClick={handleSendPostcard}
                        style={{
                          padding: '10px 18px',
                          borderRadius: '12px',
                          border: 'none',
                          background: place.accentColor,
                          color: '#FFFFFF',
                          fontSize: '13.5px',
                          fontWeight: 700,
                          cursor: busy ? 'wait' : 'pointer',
                        }}
                      >
                        {busy ? 'Stamping...' : `Mail Postcard to ${postcardRecipient}`}
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
                    <div
                      style={{
                        padding: '15px',
                        borderRadius: '18px',
                        background: '#FFFFFF',
                        border: '1.5px solid #E5E7EB',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: '10px',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#171A26' }}>
                          Mail Scrapbook Home to You
                        </div>
                        <div style={{ fontSize: '12.5px', color: '#5A6275', marginTop: '4px' }}>
                          {companionName} packs its latest diary pages and Polaroid photos straight into your real Box folder.
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handlePackScrapbookHome}
                        style={{
                          padding: '9px 14px',
                          borderRadius: '12px',
                          border: `1.5px solid ${place.accentColor}`,
                          background: place.accentSoft,
                          color: place.accentColor,
                          fontSize: '13px',
                          fontWeight: 700,
                          cursor: busy ? 'wait' : 'pointer',
                        }}
                      >
                        Pack & Mail Keepsake Parcel
                      </button>
                    </div>

                    <div
                      style={{
                        padding: '15px',
                        borderRadius: '18px',
                        background: '#FFFFFF',
                        border: '1.5px solid #E5E7EB',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: '10px',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#171A26' }}>
                          Check Mail Left for {companionName}
                        </div>
                        <div style={{ fontSize: '12.5px', color: '#5A6275', marginTop: '4px' }}>
                          See if you dropped a note in Box while away so {companionName} can read it and reply!
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleCheckIncomingMail}
                        style={{
                          padding: '9px 14px',
                          borderRadius: '12px',
                          border: '1.5px solid #1E293B',
                          background: '#1E293B',
                          color: '#FFFFFF',
                          fontSize: '13px',
                          fontWeight: 700,
                          cursor: busy ? 'wait' : 'pointer',
                        }}
                      >
                        Check Counter Mailbox
                      </button>
                    </div>
                  </div>

                  {mailboxReplies.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {mailboxReplies.map((r, i) => (
                        <div
                          key={i}
                          style={{
                            padding: '12px 14px',
                            borderRadius: '14px',
                            background: '#F2F7FF',
                            border: '1px solid #C9E0FF',
                            fontSize: '13px',
                            color: '#1E293B',
                          }}
                        >
                          <strong>{r.fileName}:</strong> {r.reaction}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* 2. PINECONE WISHING LIBRARY */}
              {place.id === 'pinecone_library' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div
                    style={{
                      padding: '16px',
                      borderRadius: '18px',
                      background: '#FFFFFF',
                      border: '1.5px solid #E5E7EB',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                    }}
                  >
                    <div style={{ fontSize: '15px', fontWeight: 800, color: '#171A26' }}>
                      Pull a Memory Jar Off the Shelf
                    </div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {['Favorite friends', 'Best treasure I found', 'Cozy afternoon', 'Forest adventure'].map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          disabled={busy}
                          onClick={() => handleReminisce(prompt)}
                          style={{
                            padding: '6px 12px',
                            borderRadius: '999px',
                            border: `1px solid ${place.accentBorder}`,
                            background: place.accentSoft,
                            color: place.accentColor,
                            fontSize: '12.5px',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <input
                        type="text"
                        value={memoryQuery}
                        onChange={(e) => setMemoryQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') void handleReminisce(memoryQuery);
                        }}
                        placeholder={`Ask ${companionName} to remember something...`}
                        style={{
                          flex: 1,
                          padding: '10px 12px',
                          borderRadius: '12px',
                          border: '1.5px solid #D8DCE6',
                          fontSize: '13.5px',
                        }}
                      />
                      <button
                        type="button"
                        disabled={busy || !memoryQuery.trim()}
                        onClick={() => handleReminisce(memoryQuery)}
                        style={{
                          padding: '10px 18px',
                          borderRadius: '12px',
                          border: 'none',
                          background: place.accentColor,
                          color: '#FFFFFF',
                          fontSize: '13.5px',
                          fontWeight: 700,
                          cursor: busy ? 'wait' : 'pointer',
                        }}
                      >
                        Reminisce
                      </button>
                    </div>

                    {memoriesLoaded && recalledMemories.length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '4px' }}>
                        {recalledMemories.map((m, idx) => (
                          <div
                            key={idx}
                            style={{
                              padding: '11px 14px',
                              borderRadius: '14px',
                              background: '#F4FBFB',
                              border: '1px solid #CBECE9',
                              fontSize: '13px',
                              color: '#1E293B',
                            }}
                          >
                            <div>{m.summary}</div>
                            <div style={{ fontSize: '11px', color: '#5A7377', marginTop: '4px', fontWeight: 700 }}>
                              Feeling: {m.emotionalContext}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {lifeChapters.length > 0 && (
                    <div
                      style={{
                        padding: '16px',
                        borderRadius: '18px',
                        background: '#FFFFFF',
                        border: '1.5px solid #E5E7EB',
                      }}
                    >
                      <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#171A26', marginBottom: '10px' }}>
                        {companionName}'s Emerging Life Chapters
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '10px' }}>
                        {lifeChapters.map((ch, idx) => (
                          <div
                            key={idx}
                            style={{
                              padding: '11px 13px',
                              borderRadius: '14px',
                              background: '#F8FAFC',
                              border: '1px solid #E2E8F0',
                            }}
                          >
                            <div style={{ fontSize: '13px', fontWeight: 800, color: place.accentColor }}>{ch.title}</div>
                            <div style={{ fontSize: '12px', color: '#475569', marginTop: '3px' }}>{ch.detail}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 3. DEEPGRAM STARLIGHT RADIO STATION */}
              {place.id === 'deepgram_radio' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div
                    style={{
                      padding: '16px',
                      borderRadius: '18px',
                      background: '#FFFFFF',
                      border: '1.5px solid #E5E7EB',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div style={{ fontSize: '15px', fontWeight: 800, color: '#171A26' }}>
                        Live On-Air Pet Broadcast
                      </div>
                      <span
                        style={{
                          padding: '4px 10px',
                          borderRadius: '999px',
                          background: onAirPlaying ? '#EF4444' : '#FEE2E2',
                          color: onAirPlaying ? '#FFFFFF' : '#B91C1C',
                          fontSize: '11px',
                          fontWeight: 800,
                          letterSpacing: '0.06em',
                        }}
                      >
                        {onAirPlaying ? '● ON AIR' : 'STUDIO READY'}
                      </span>
                    </div>
                    <textarea
                      value={broadcastText}
                      onChange={(e) => setBroadcastText(e.target.value)}
                      rows={3}
                      maxLength={320}
                      style={{
                        width: '100%',
                        boxSizing: 'border-box',
                        padding: '10px 12px',
                        borderRadius: '12px',
                        border: '1.5px solid #D8DCE6',
                        fontSize: '13.5px',
                        fontFamily: 'inherit',
                      }}
                    />
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        disabled={busy || !broadcastText.trim()}
                        onClick={() => handleGoOnAir(broadcastText)}
                        style={{
                          padding: '10px 18px',
                          borderRadius: '12px',
                          border: 'none',
                          background: place.accentColor,
                          color: '#FFFFFF',
                          fontSize: '13.5px',
                          fontWeight: 700,
                          cursor: busy ? 'wait' : 'pointer',
                        }}
                      >
                        {onAirPlaying ? 'Broadcasting...' : `Broadcast in ${companionName}'s Voice`}
                      </button>
                      {latestDiaryBody && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            const excerpt = `${latestDiaryTitle ? `${latestDiaryTitle}. ` : ''}${latestDiaryBody.slice(0, 220)}`;
                            setBroadcastText(excerpt);
                            void handleGoOnAir(excerpt);
                          }}
                          style={{
                            padding: '10px 14px',
                            borderRadius: '12px',
                            border: `1.5px solid ${place.accentColor}`,
                            background: place.accentSoft,
                            color: place.accentColor,
                            fontSize: '13px',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          Read Latest Diary On Air
                        </button>
                      )}
                    </div>
                  </div>

                  <div
                    style={{
                      padding: '16px',
                      borderRadius: '18px',
                      background: '#FFFFFF',
                      border: '1.5px solid #E5E7EB',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                    }}
                  >
                    <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#171A26' }}>
                      Caretaker Call-In Line
                    </div>
                    <div style={{ fontSize: '12.5px', color: '#5A6275' }}>
                      Tap the microphone to speak a live message to the studio. {companionName} will listen and reply out loud!
                    </div>
                    <div>
                      <button
                        type="button"
                        disabled={busy && !recordingCallIn}
                        onClick={handleToggleCallInMic}
                        style={{
                          padding: '10px 18px',
                          borderRadius: '12px',
                          border: 'none',
                          background: recordingCallIn ? '#DC2626' : '#171A26',
                          color: '#FFFFFF',
                          fontSize: '13.5px',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {recordingCallIn ? 'Stop & Send Call-In' : 'Speak Into Studio Mic'}
                      </button>
                    </div>
                    {callInTranscript && (
                      <div style={{ fontSize: '13px', color: '#334155', background: '#F8FAFC', padding: '10px 12px', borderRadius: '12px' }}>
                        <strong>You called in:</strong> "{callInTranscript}"
                      </div>
                    )}
                    {petRadioReply && (
                      <div style={{ fontSize: '13px', color: '#0F5146', background: '#E6FBF7', padding: '10px 12px', borderRadius: '12px' }}>
                        <strong>{companionName} on air:</strong> "{petRadioReply}"
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 4. FLY.IO SKYPORT & VILLAGE GAZETTE */}
              {place.id === 'flyio_skyport' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div
                    style={{
                      padding: '18px',
                      borderRadius: '20px',
                      background: 'linear-gradient(135deg, #2E1065 0%, #5B21B6 60%, #7C3AED 100%)',
                      color: '#FFFFFF',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px',
                    }}
                  >
                    <div style={{ fontSize: '11px', fontWeight: 800, letterSpacing: '0.09em', opacity: 0.85 }}>
                      SKYPORT TELESCOPE VIEW
                    </div>
                    <div style={{ fontSize: '18px', fontWeight: 800 }}>
                      {companionName}'s Floating Cloud Sanctuary
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
                      <div style={{ padding: '10px 12px', borderRadius: '14px', background: 'rgba(255,255,255,0.14)' }}>
                        <div style={{ fontSize: '11px', opacity: 0.82 }}>Island Status</div>
                        <div style={{ fontSize: '13.5px', fontWeight: 700, marginTop: '2px' }}>
                          {skyStatus?.homeState ?? 'Cozy & Awake'}
                        </div>
                      </div>
                      <div style={{ padding: '10px 12px', borderRadius: '14px', background: 'rgba(255,255,255,0.14)' }}>
                        <div style={{ fontSize: '11px', opacity: 0.82 }}>Memories Lived</div>
                        <div style={{ fontSize: '13.5px', fontWeight: 700, marginTop: '2px' }}>
                          {skyStatus?.memoriesCount ?? 0} cherished moments
                        </div>
                      </div>
                      <div style={{ padding: '10px 12px', borderRadius: '14px', background: 'rgba(255,255,255,0.14)' }}>
                        <div style={{ fontSize: '11px', opacity: 0.82 }}>Sky Forecast</div>
                        <div style={{ fontSize: '13.5px', fontWeight: 700, marginTop: '2px' }}>
                          {skyStatus?.moodLabel ?? 'Clear Skies'}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '4px' }}>
                      <button
                        type="button"
                        onClick={() => setActiveTab('stories')}
                        style={{
                          padding: '10px 16px',
                          borderRadius: '12px',
                          border: 'none',
                          background: '#FFFFFF',
                          color: '#4C1D95',
                          fontSize: '13px',
                          fontWeight: 800,
                          cursor: 'pointer',
                        }}
                      >
                        Open Village Gazette Stories
                      </button>
                      <a
                        href="https://fly.io/blog/"
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          padding: '10px 16px',
                          borderRadius: '12px',
                          border: '1px solid rgba(255,255,255,0.45)',
                          color: '#FFFFFF',
                          textDecoration: 'none',
                          fontSize: '13px',
                          fontWeight: 700,
                        }}
                      >
                        Browse Fly.io Blog ↗
                      </a>
                    </div>
                  </div>
                </div>
              )}

              {/* 5. WORKOS SANCTUARY GATEHOUSE */}
              {place.id === 'workos_gatehouse' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div
                    style={{
                      padding: '16px',
                      borderRadius: '18px',
                      background: '#FFFFFF',
                      border: '1.5px solid #E5E7EB',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                      <div>
                        <div style={{ fontSize: '15px', fontWeight: 800, color: '#171A26' }}>
                          {companionName}'s Official Travel Passport
                        </div>
                        <div style={{ fontSize: '12.5px', color: '#5A6275', marginTop: '2px' }}>
                          Caretaker on file: <strong>{caretakerEmail || 'Verified Sanctuary Caretaker'}</strong>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleStampPassport}
                        style={{
                          padding: '10px 16px',
                          borderRadius: '12px',
                          border: 'none',
                          background: passportSealed ? '#15803D' : place.accentColor,
                          color: '#FFFFFF',
                          fontSize: '13px',
                          fontWeight: 700,
                          cursor: busy ? 'wait' : 'pointer',
                        }}
                      >
                        {passportSealed ? '✓ Golden Seal Stamped' : 'Stamp & Seal Passport'}
                      </button>
                    </div>

                    {sealSummary && (
                      <div
                        style={{
                          padding: '10px 13px',
                          borderRadius: '12px',
                          background: '#F0FDF4',
                          border: '1px solid #BBF7D0',
                          color: '#166534',
                          fontSize: '12.5px',
                          fontWeight: 700,
                        }}
                      >
                        {sealSummary}
                      </div>
                    )}

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '10px' }}>
                      {WORLD_STAMP_LIST.map((st) => {
                        const stamped = visitedSet.has(st.id);
                        return (
                          <div
                            key={st.id}
                            style={{
                              padding: '10px',
                              borderRadius: '14px',
                              border: stamped ? '1.5px dashed #D97706' : '1.5px dashed #CBD5E1',
                              background: stamped ? '#FFFBEB' : '#F8FAFC',
                              textAlign: 'center',
                              opacity: stamped ? 1 : 0.6,
                            }}
                          >
                            <div style={{ fontSize: '20px' }}>{st.icon}</div>
                            <div style={{ fontSize: '12px', fontWeight: 800, color: '#1E293B', marginTop: '4px' }}>
                              {st.name}
                            </div>
                            <div
                              style={{
                                fontSize: '10.5px',
                                fontWeight: 800,
                                color: stamped ? '#B45309' : '#94A3B8',
                                marginTop: '2px',
                              }}
                            >
                              {stamped ? 'STAMPED' : 'UNVISITED'}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Collectible Tip Card for Finding the Sculpted 3D Logo in the World */}
              <div
                style={{
                  padding: '12px 15px',
                  borderRadius: '16px',
                  background: '#FAF8F3',
                  border: '1px solid #ECE6DA',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                }}
              >
                <img
                  src={place.logoIconUrl}
                  alt={place.logoName}
                  style={{ width: '44px', height: '44px', objectFit: 'contain', flexShrink: 0 }}
                />
                <div style={{ fontSize: '12.5px', color: '#4B5568', lineHeight: 1.45 }}>
                  <strong style={{ color: '#171A26' }}>Hidden World Collectible: {place.logoName}</strong>
                  <br />
                  {ownedLogoAlready
                    ? `You already found the sculpted 3D ${place.partnerName} Emblem in ${place.destinationLabel}! Inspect it in 3D inside your Collection.`
                    : `Look around ${place.destinationLabel} for the glowing sculpted 3D ${place.partnerName} Emblem to add it to your inventory!`}
                </div>
              </div>
            </>
          ) : (
            /* ILLUSTRATED STORIES & GAZETTE BLOG READER */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {place.stories.map((st, idx) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setSelectedStoryIdx(idx)}
                    style={{
                      padding: '7px 13px',
                      borderRadius: '999px',
                      border: selectedStoryIdx === idx ? `1.5px solid ${place.accentColor}` : '1px solid #DDD8CE',
                      background: selectedStoryIdx === idx ? place.accentSoft : '#FFFFFF',
                      color: selectedStoryIdx === idx ? place.accentColor : '#334155',
                      fontSize: '12.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {idx + 1}. {st.tag}
                  </button>
                ))}
                </div>
                <a
                  href={place.siteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '5px 12px',
                    borderRadius: '999px',
                    background: '#FFFFFF',
                    border: '1px solid #E5E7EB',
                    textDecoration: 'none',
                  }}
                >
                  <img
                    src={place.officialLogoUrl}
                    alt={place.partnerName}
                    style={{ height: '18px', width: 'auto', objectFit: 'contain', display: 'block' }}
                  />
                </a>
              </div>

              {activeStory && (
                <article
                  style={{
                    borderRadius: '20px',
                    border: '1px solid #E8E3D9',
                    overflow: 'hidden',
                    background: '#FFFFFF',
                  }}
                >
                  <div
                    style={{
                      padding: '22px',
                      background: activeStory.heroGradient,
                      color: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '16px',
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '11px', fontWeight: 800, letterSpacing: '0.09em', opacity: 0.9 }}>
                        {activeStory.tag} · {activeStory.readTime}
                      </div>
                      <h3 style={{ margin: '6px 0 6px', fontSize: '20px', fontWeight: 800, lineHeight: 1.25 }}>
                        {activeStory.title}
                      </h3>
                      <p style={{ margin: 0, fontSize: '13.5px', opacity: 0.92, lineHeight: 1.45 }}>
                        {activeStory.subtitle}
                      </p>
                    </div>
                    <img
                      src={activeStory.heroIconUrl}
                      alt={activeStory.title}
                      style={{
                        width: '84px',
                        height: '84px',
                        objectFit: 'contain',
                        background: 'rgba(255,255,255,0.18)',
                        borderRadius: '20px',
                        padding: '8px',
                        flexShrink: 0,
                      }}
                    />
                  </div>

                  <div style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {activeStory.bodyParagraphs.map((para, pIdx) => (
                      <p
                        key={pIdx}
                        style={{
                          margin: 0,
                          fontSize: '14.5px',
                          color: '#2B3140',
                          lineHeight: 1.65,
                        }}
                      >
                        {para}
                      </p>
                    ))}
                    <blockquote
                      style={{
                        margin: '4px 0',
                        padding: '12px 16px',
                        borderLeft: `4px solid ${place.accentColor}`,
                        background: place.accentSoft,
                        borderRadius: '0 12px 12px 0',
                        fontSize: '13.5px',
                        fontStyle: 'italic',
                        color: '#1E293B',
                      }}
                    >
                      "{activeStory.highlightQuote}"
                    </blockquote>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', paddingTop: '6px' }}>
                      <a
                        href={activeStory.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          padding: '9px 16px',
                          borderRadius: '12px',
                          background: place.accentColor,
                          color: '#FFFFFF',
                          textDecoration: 'none',
                          fontSize: '13px',
                          fontWeight: 700,
                        }}
                      >
                        {activeStory.externalLabel} ↗
                      </a>
                      <a
                        href={place.siteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          fontSize: '12.5px',
                          fontWeight: 700,
                          color: place.accentColor,
                          textDecoration: 'none',
                        }}
                      >
                        {place.siteLabel} ↗
                      </a>
                    </div>
                  </div>
                </article>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
