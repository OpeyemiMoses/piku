import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { PartnerPlaceSpec } from '../lib/partnerWorlds.ts';
import {
  playModeledCompanionSpeech,
  startMicRecorder,
  stopCompanionSpeech,
  type ActiveVoiceRecorder,
  type SpeakResponsePayload,
} from '../shared/lib/pet-voice.ts';
import { CoinValue, LockIcon, MicIcon, SparkleIcon, VolumeOnIcon } from '../shared/components/UiIcons.tsx';

export type ApiFetchFn = <T = any>(
  path: string,
  options?: { method?: string; body?: unknown; token?: string | null },
) => Promise<T>;

export interface VaultStatePayload {
  placeId: string;
  partnerName: string;
  logoItemId: string;
  logoName: string;
  solveCount: number;
  currentTier: number;
  ownedQty: number;
  spareQty: number;
  cooldownRemainingSeconds: number;
  challenge: {
    challengeId: string;
    tier: number;
    tierLabel: string;
    kind: string;
    kindLabel: string;
    prompt: string;
    encodedMessage: string | null;
    decoderRule: string | null;
    hint: string;
  };
}

// ============================================================================
// EMBLEM VAULT TAB (Progressive Partner-Specific Riddles & Encoded Ciphers)
// ============================================================================
export const PartnerEmblemVaultTab: React.FC<{
  place: PartnerPlaceSpec;
  companionName: string;
  apiFetch: ApiFetchFn;
  onInventoryUpdated: () => Promise<void> | void;
}> = ({ place, companionName, apiFetch, onInventoryUpdated }) => {
  const [vault, setVault] = useState<VaultStatePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [answer, setAnswer] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [wonReveal, setWonReveal] = useState<{
    canonicalAnswer: string;
    didYouKnow: string;
    message: string;
    ownedQty: number;
    spareQty: number;
  } | null>(null);

  const loadVault = async () => {
    setLoading(true);
    try {
      const data = await apiFetch<VaultStatePayload>(`/api/world/partner-vault/${encodeURIComponent(place.id)}`);
      setVault(data);
    } catch (err: any) {
      setFeedback({ ok: false, text: err?.message ?? 'Could not open Emblem Vault right now.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadVault();
  }, [place.id]);

  const handleReroll = async () => {
    setSubmitting(true);
    setFeedback(null);
    setShowHint(false);
    setAnswer('');
    try {
      const data = await apiFetch<VaultStatePayload>(
        `/api/world/partner-vault/${encodeURIComponent(place.id)}/reroll`,
        { method: 'POST', body: {} },
      );
      setVault(data);
    } catch (err: any) {
      setFeedback({ ok: false, text: err?.message ?? 'Could not draw a new puzzle.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async () => {
    if (!answer.trim() || submitting) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await apiFetch<any>(`/api/world/partner-vault/${encodeURIComponent(place.id)}/solve`, {
        method: 'POST',
        body: { answer: answer.trim() },
      });
      if (res?.correct) {
        setWonReveal({
          canonicalAnswer: String(res.canonicalAnswer ?? answer.trim()),
          didYouKnow: String(res.didYouKnow ?? ''),
          message: String(res.message ?? 'Vault unlocked!'),
          ownedQty: Number(res.ownedQty ?? 1),
          spareQty: Number(res.spareQty ?? 0),
        });
        setAnswer('');
        setShowHint(false);
        if (res.vault) setVault(res.vault as VaultStatePayload);
        await onInventoryUpdated();
      } else {
        setFeedback({ ok: false, text: String(res?.message ?? 'Not quite right, try again!') });
      }
    } catch (err: any) {
      setFeedback({ ok: false, text: err?.message ?? 'Could not check answer right now.' });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !vault) {
    return (
      <div style={{ padding: 20, textAlign: 'center', fontSize: 13, color: '#64748B' }}>
        Unlocking the {place.partnerName} Emblem Vault...
      </div>
    );
  }

  const cooldownMin = vault && vault.cooldownRemainingSeconds > 0 ? Math.ceil(vault.cooldownRemainingSeconds / 60) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Emblem Header & Mastery Status */}
      <div
        style={{
          padding: 15,
          borderRadius: 18,
          background: place.accentSoft,
          border: `1.5px solid ${place.accentBorder}`,
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          flexWrap: 'wrap',
        }}
      >
        <img
          src={place.logoIconUrl}
          alt={place.logoName}
          style={{
            width: 58,
            height: 58,
            borderRadius: 16,
            background: '#FFFFFF',
            border: `1.5px solid ${place.accentBorder}`,
            padding: 5,
            objectFit: 'contain',
          }}
        />
        <div style={{ flex: 1, minWidth: 180 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <strong style={{ fontSize: 15.5, color: '#171A26' }}>{place.logoName}</strong>
            {vault && (
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 800,
                  padding: '3px 9px',
                  borderRadius: 999,
                  background: '#FFFFFF',
                  color: place.accentColor,
                  border: `1px solid ${place.accentBorder}`,
                }}
              >
                {vault.challenge.tierLabel}
              </span>
            )}
          </div>
          <div style={{ fontSize: 12.5, color: '#475569', marginTop: 4, lineHeight: 1.45 }}>
            {vault && vault.ownedQty === 0
              ? `Emblems cannot be picked up for free! Solve this ${place.partnerName} riddle or cipher to unlock your first 3D Emblem.`
              : `You own ×${vault?.ownedQty ?? 1} (${vault?.spareQty ?? 0} spare for the Player Bazaar). Each extra win unlocks a harder cipher tier!`}
          </div>
        </div>
      </div>

      {/* Celebratory "Did You Know?" Reveal Card after solving */}
      {wonReveal && (
        <div
          style={{
            padding: 16,
            borderRadius: 18,
            background: 'linear-gradient(135deg, #ECFDF3 0%, #F0F9FF 100%)',
            border: '1.5px solid #86EFAC',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 14.5, fontWeight: 900, color: '#14532D' }}>
            <SparkleIcon size={16} />
            <span>{wonReveal.message}</span>
          </div>
          <div style={{ fontSize: 12.5, color: '#1E293B', lineHeight: 1.55 }}>
            <strong>Decoded Answer:</strong> {wonReveal.canonicalAnswer}
          </div>
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 12,
              background: '#FFFFFF',
              border: '1px solid #BBF7D0',
              fontSize: 12.5,
              color: '#1E293B',
              lineHeight: 1.5,
            }}
          >
            <strong style={{ color: place.accentColor }}>Did you know about {place.partnerName}?</strong>{' '}
            {wonReveal.didYouKnow}
          </div>
          <div>
            <button
              type="button"
              className="btn-mist"
              style={{ fontSize: 12, padding: '6px 12px' }}
              onClick={() => setWonReveal(null)}
            >
              Continue to Next Vault Tier
            </button>
          </div>
        </div>
      )}

      {/* Active Riddle or Encoded Cipher Card */}
      {vault && (
        <div
          style={{
            padding: 16,
            borderRadius: 18,
            background: '#FFFFFF',
            border: '1.5px solid #E2E8F0',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 11.5,
                fontWeight: 800,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                color: place.accentColor,
              }}
            >
              <LockIcon size={13} />
              <span>{vault.challenge.kindLabel}</span>
            </span>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleReroll()}
              style={{
                padding: '5px 11px',
                borderRadius: 999,
                border: '1px solid #CBD5E1',
                background: '#F8FAFC',
                color: '#334155',
                fontSize: 11.5,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              New Random Puzzle
            </button>
          </div>

          <div style={{ fontSize: 14, fontWeight: 600, color: '#171A26', lineHeight: 1.55 }}>
            {vault.challenge.prompt}
          </div>

          {vault.challenge.encodedMessage && (
            <div
              style={{
                padding: '13px 16px',
                borderRadius: 14,
                background: '#0F172A',
                color: '#F8FAFC',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                fontSize: 17,
                fontWeight: 800,
                letterSpacing: '0.12em',
                textAlign: 'center',
                wordBreak: 'break-word',
              }}
            >
              {vault.challenge.encodedMessage}
            </div>
          )}

          {vault.challenge.decoderRule && (
            <div
              style={{
                padding: '8px 12px',
                borderRadius: 11,
                background: '#F8FAFC',
                border: '1px solid #E2E8F0',
                fontSize: 12,
                color: '#475569',
                fontWeight: 600,
              }}
            >
              <strong>Cipher Key:</strong> {vault.challenge.decoderRule}
            </div>
          )}

          {showHint && (
            <div
              style={{
                padding: '9px 12px',
                borderRadius: 11,
                background: '#FFFBEB',
                border: '1px solid #FDE68A',
                fontSize: 12.5,
                color: '#78350F',
                fontWeight: 600,
              }}
            >
              <strong>{companionName}&apos;s Hint:</strong> {vault.challenge.hint}
            </div>
          )}

          {cooldownMin > 0 ? (
            <div
              style={{
                padding: '11px 14px',
                borderRadius: 12,
                background: '#F1F5F9',
                color: '#334155',
                fontSize: 12.5,
                fontWeight: 700,
              }}
            >
              Vault recharging for spare copies ({cooldownMin} min remaining). Come back soon to earn another Bazaar spare!
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                type="text"
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleSubmit();
                }}
                placeholder="Type your decoded answer..."
                style={{
                  flex: '1 1 200px',
                  padding: '10px 13px',
                  borderRadius: 12,
                  border: '1.5px solid #CBD5E1',
                  fontSize: 14,
                  fontWeight: 700,
                }}
              />
              <button
                type="button"
                onClick={() => setShowHint((h) => !h)}
                style={{
                  padding: '10px 13px',
                  borderRadius: 12,
                  border: '1px solid #CBD5E1',
                  background: '#FFFFFF',
                  color: '#334155',
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {showHint ? 'Hide Hint' : 'Show Hint'}
              </button>
              <button
                type="button"
                disabled={submitting || !answer.trim()}
                onClick={() => void handleSubmit()}
                style={{
                  padding: '10px 18px',
                  borderRadius: 12,
                  border: 'none',
                  background: place.accentColor,
                  color: '#FFFFFF',
                  fontSize: 13.5,
                  fontWeight: 800,
                  cursor: submitting ? 'wait' : 'pointer',
                }}
              >
                {submitting ? 'Checking...' : 'Unlock Vault'}
              </button>
            </div>
          )}

          {feedback && (
            <div
              style={{
                padding: '9px 12px',
                borderRadius: 11,
                background: feedback.ok ? '#ECFDF3' : '#FFF1F2',
                border: `1px solid ${feedback.ok ? '#86EFAC' : '#FECDD3'}`,
                color: feedback.ok ? '#166534' : '#9F1239',
                fontSize: 12.5,
                fontWeight: 700,
              }}
            >
              {feedback.text}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 1. BOX POST OFFICE PLAY ROOM: Express Parcel Sorter + Compact Scrapbook Press
// ============================================================================
interface BoxParcelCard {
  label: string;
  detail: string;
  folder: 'Diaries' | 'Photos' | 'Shared' | 'Reading';
}

const BOX_PARCEL_POOL: BoxParcelCard[] = [
  { label: 'Rainy Forest Journal (.md)', detail: 'Handwritten first-person reflections from Mosslight Forest', folder: 'Diaries' },
  { label: 'Sunbeam Photo Booth Snap (.png)', detail: 'Fresh Polaroid captured with a sparkling frame', folder: 'Photos' },
  { label: 'Friendship Almanac (.md)', detail: 'Co-authored story meant for BOTH you and your friend to read', folder: 'Shared' },
  { label: 'Weekend Beach Wish Note', detail: 'A travel wish your caretaker left for your pet to read next', folder: 'Reading' },
  { label: 'Tideglass Sunset Snapshot (.png)', detail: 'Retro Field Camera photo taken by the boardwalk', folder: 'Photos' },
  { label: 'Cozy Afternoon Entry (.md)', detail: 'Personal diary page about tea at Whisker Cafe', folder: 'Diaries' },
  { label: 'Village Picnic Guide (.md)', detail: 'Shared club checklist open to all invited friends', folder: 'Shared' },
  { label: 'Caretaker Bedtime Story (.txt)', detail: 'A bedtime note dropped into Box for your companion to read', folder: 'Reading' },
];

export const BoxPlayRoom: React.FC<{
  place: PartnerPlaceSpec;
  companionName: string;
  friends: Array<{ companionId: string; companionName: string }>;
  apiFetch: ApiFetchFn;
  onStatus: (msg: string) => void;
  onInventoryUpdated: () => Promise<void> | void;
}> = ({ place, companionName, friends, apiFetch, onStatus, onInventoryUpdated }) => {
  const [deck, setDeck] = useState<BoxParcelCard[]>(() =>
    [...BOX_PARCEL_POOL].sort(() => Math.random() - 0.5).slice(0, 5),
  );
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [lastFeedback, setLastFeedback] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showVaultTools, setShowVaultTools] = useState(false);
  const [readingNote, setReadingNote] = useState('');
  const [chronicleSummary, setChronicleSummary] = useState<string | null>(null);

  const currentParcel = deck[idx];

  const handleSort = async (chosen: BoxParcelCard['folder']) => {
    if (!currentParcel || finished) return;
    const isRight = chosen === currentParcel.folder;
    const nextScore = score + (isRight ? 1 : 0);
    setScore(nextScore);
    setLastFeedback(
      isRight
        ? `Sorted cleanly into /${chosen}/!`
        : `Oops, that belonged in /${currentParcel.folder}/ (Box keeps each folder organized with its own permissions).`,
    );

    if (idx + 1 >= deck.length) {
      setFinished(true);
      if (nextScore >= 4) {
        try {
          const reward = await apiFetch<any>('/api/world/activity', {
            method: 'POST',
            body: {
              destinationId: place.destinationId,
              activityTitle: 'Box Express Parcel Sorter',
              summary: `Sorted ${nextScore}/5 village parcels cleanly at the Box Post Office!`,
              coins: 15,
            },
          });
          onStatus(
            reward?.cooldownActive
              ? `Great sorting (${nextScore}/5)! Coin reward is cooling down, but ${companionName} loved helping at the counter.`
              : `Sorted ${nextScore}/5 parcels! Earned +${reward?.earnedCoins ?? 15} Star Coins at Box Post Office!`,
          );
          await onInventoryUpdated();
        } catch {
          // ignore
        }
      }
    } else {
      setIdx((i) => i + 1);
    }
  };

  const resetSorter = () => {
    setDeck([...BOX_PARCEL_POOL].sort(() => Math.random() - 0.5).slice(0, 5));
    setIdx(0);
    setScore(0);
    setFinished(false);
    setLastFeedback(null);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Mini-Game Card */}
      <div style={{ padding: 16, borderRadius: 18, background: '#FFFFFF', border: '1.5px solid #D7E6FF', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div>
            <div style={{ fontSize: 15, fontWeight: 800, color: '#171A26' }}>Express Parcel Sorter</div>
            <div style={{ fontSize: 12, color: '#5A6275' }}>
              Help {companionName} route 5 incoming files into the right Box folders (4/5 wins <CoinValue amount={15} size={12} />).
            </div>
          </div>
          <span style={{ fontSize: 12, fontWeight: 800, padding: '4px 10px', borderRadius: 999, background: place.accentSoft, color: place.accentColor }}>
            {Math.min(idx + (finished ? 0 : 1), deck.length)}/{deck.length} · Score {score}
          </span>
        </div>

        {!finished && currentParcel ? (
          <>
            <div style={{ padding: 14, borderRadius: 14, background: '#F4F8FF', border: '1px solid #C9E0FF' }}>
              <div style={{ fontSize: 14.5, fontWeight: 800, color: '#0F172A' }}>{currentParcel.label}</div>
              <div style={{ fontSize: 12.5, color: '#475569', marginTop: 4 }}>{currentParcel.detail}</div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
              {(['Diaries', 'Photos', 'Shared', 'Reading'] as const).map((folder) => (
                <button
                  key={folder}
                  type="button"
                  onClick={() => void handleSort(folder)}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 12,
                    border: `1.5px solid ${place.accentBorder}`,
                    background: '#FFFFFF',
                    color: '#171A26',
                    fontSize: 13,
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  /{folder}/
                </button>
              ))}
            </div>
          </>
        ) : (
          <div style={{ padding: 14, borderRadius: 14, background: '#ECFDF3', border: '1px solid #BBF7D0', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 14, fontWeight: 800, color: '#14532D' }}>
              Shift Complete! You sorted {score} out of 5 parcels accurately.
            </div>
            <div style={{ fontSize: 12.5, color: '#1E293B' }}>
              <strong>Box Fun Fact:</strong> Box turns organized folders into a secure context layer where agents respect permissions and never mix private diaries with shared club files.
            </div>
            <div>
              <button type="button" className="btn-black" style={{ padding: '8px 14px', fontSize: 12.5 }} onClick={resetSorter}>
                Play Another Round
              </button>
            </div>
          </div>
        )}

        {lastFeedback && <div style={{ fontSize: 12, fontWeight: 700, color: place.accentColor }}>{lastFeedback}</div>}
      </div>

      {/* Compact Real Box Keepsake Press */}
      <div style={{ padding: 14, borderRadius: 18, background: '#F8FAFC', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: 13.5, fontWeight: 800, color: '#171A26' }}>Real Box Keepsake Press</div>
            <div style={{ fontSize: 11.5, color: '#64748B' }}>Archive your scrapbook or co-author a living Markdown Chronicle into Box.</div>
          </div>
          <button
            type="button"
            className="btn-mist"
            style={{ fontSize: 12, padding: '6px 12px' }}
            onClick={() => setShowVaultTools((s) => !s)}
          >
            {showVaultTools ? 'Hide Press' : 'Open Press'}
          </button>
        </div>
        {showVaultTools && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                type="text"
                value={readingNote}
                onChange={(e) => setReadingNote(e.target.value)}
                placeholder={`Drop a quick travel wish for ${companionName} into Box /Reading/...`}
                style={{ flex: '1 1 200px', padding: '8px 11px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 12.5 }}
              />
              <button
                type="button"
                disabled={busy || !readingNote.trim()}
                className="btn-mist"
                style={{ fontSize: 12, padding: '8px 12px' }}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const res = await apiFetch<any>('/api/vault/box/reading', {
                      method: 'POST',
                      body: { title: 'Travel Wish', note: readingNote.trim() },
                    });
                    setReadingNote('');
                    onStatus(`Saved your note to Box (${res.boxPath})!`);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Save Note
              </button>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                disabled={busy}
                className="btn-mist"
                style={{ fontSize: 12, padding: '8px 12px' }}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const res = await apiFetch<any>('/api/vault/box/sync', { method: 'POST', body: {} });
                    onStatus(`Packed ${res.archivedDiaries} diaries & ${res.archivedPhotos} Polaroids into your Box vault!`);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Pack Scrapbook to Box
              </button>
              <button
                type="button"
                disabled={busy}
                className="btn-black"
                style={{ fontSize: 12, padding: '8px 12px' }}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const firstFriend = friends[0];
                    const res = await apiFetch<any>('/api/vault/box/chronicle', {
                      method: 'POST',
                      body: firstFriend ? { friendCompanionId: firstFriend.companionId, friendName: firstFriend.companionName } : {},
                    });
                    setChronicleSummary(`Read ${res.filesReadCount} Box file(s) -> Saved "${res.title}" to ${res.boxPath}. Next recommended outing: ${res.suggestedDestination?.name}!`);
                    onStatus(`Wrote "${res.title}" into Box!`);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {friends[0] ? `Co-Author Shared Almanac with ${friends[0].companionName}` : 'Write Field Report From Box'}
              </button>
            </div>
            {chronicleSummary && (
              <div style={{ fontSize: 12, color: '#0F5132', background: '#ECFDF3', padding: '8px 11px', borderRadius: 10, fontWeight: 600 }}>
                {chronicleSummary}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 2. PINECONE WISHING LIBRARY PLAY ROOM: Semantic Hot-or-Cold + Kindred Spirits
// ============================================================================
const PINECONE_MYSTERY_JARS = [
  {
    vibeClue: 'Warm mug aroma, soft jazz, and freshly baked sweet treats on a wooden counter.',
    keywords: ['cafe', 'coffee', 'tea', 'bakery', 'cake', 'pastry', 'whisker', 'treat', 'snack', 'latte', 'warm'],
    revealTitle: 'Cozy Afternoon at Whisker Cafe',
    fact: 'Pinecone matches meaning, not exact spelling: words like "warm mug" and "coffee shop" sit close together in vector space!',
  },
  {
    vibeClue: 'Glowing toadstools, fireflies floating under mossy cedar branches, and quiet woodland trails.',
    keywords: ['forest', 'moss', 'mosslight', 'tree', 'trees', 'mushroom', 'firefly', 'fireflies', 'wood', 'woods', 'nature', 'trail'],
    revealTitle: 'Twilight Stroll Through Mosslight Forest',
    fact: 'Pinecone Hybrid Search blends semantic vibes with exact keywords so both poetic clues and specific names hit cleanly.',
  },
  {
    vibeClue: 'Crashing turquoise waves, salty sea breeze, glowing seashells, and warm golden sand.',
    keywords: ['beach', 'ocean', 'sea', 'wave', 'waves', 'sand', 'shell', 'seashell', 'tide', 'tideglass', 'water', 'shore'],
    revealTitle: 'Seashell Hunt on Tideglass Beach',
    fact: 'Each companion in PIKU keeps its own Pinecone namespace while publishing discoveries into a shared world_collective swarm store!',
  },
];

export const PineconePlayRoom: React.FC<{
  place: PartnerPlaceSpec;
  companionName: string;
  apiFetch: ApiFetchFn;
  onStatus: (msg: string) => void;
  onInventoryUpdated: () => Promise<void> | void;
}> = ({ place, companionName, apiFetch, onStatus, onInventoryUpdated }) => {
  const [jarIdx, setJarIdx] = useState(() => Math.floor(Math.random() * PINECONE_MYSTERY_JARS.length));
  const [guess, setGuess] = useState('');
  const [warmth, setWarmth] = useState<number | null>(null);
  const [solved, setSolved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [liveHits, setLiveHits] = useState<Array<{ summary: string; owner?: string }>>([]);
  const [kindred, setKindred] = useState<
    Array<{ companionId: string; companionName: string; ownerUsername: string; compatibilityScore: number; isFriend: boolean }>
  >([]);

  const jar = PINECONE_MYSTERY_JARS[jarIdx % PINECONE_MYSTERY_JARS.length]!;

  useEffect(() => {
    let cancelled = false;
    void apiFetch<any>('/api/memories/brain/kindred')
      .then((res) => {
        if (!cancelled && Array.isArray(res?.matches)) setKindred(res.matches.slice(0, 3));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [apiFetch]);

  const handleSenseVibe = async () => {
    if (!guess.trim() || busy) return;
    setBusy(true);
    try {
      const lower = guess.toLowerCase();
      const matchedCount = jar.keywords.filter((kw) => lower.includes(kw)).length;
      // Query real Pinecone Hybrid Swarm Search alongside the mystery jar!
      const res = await apiFetch<any>('/api/memories/brain/search', {
        method: 'POST',
        body: { query: guess.trim(), scope: 'hybrid', topK: 3 },
      }).catch(() => null);

      const combinedHits: Array<{ summary: string; owner?: string }> = [];
      if (Array.isArray(res?.hits)) {
        res.hits.slice(0, 2).forEach((h: any) => combinedHits.push({ summary: String(h.summary ?? '') }));
      }
      if (Array.isArray(res?.collectiveHits)) {
        res.collectiveHits
          .slice(0, 2)
          .forEach((c: any) => combinedHits.push({ summary: String(c.summary ?? ''), owner: String(c.companionName ?? 'Village Pet') }));
      }
      setLiveHits(combinedHits);

      const topBackendScore = Number(res?.hits?.[0]?.score ?? res?.collectiveHits?.[0]?.score ?? 0.35);
      const pct = Math.min(99, Math.round(matchedCount >= 2 ? 93 : matchedCount === 1 ? 82 : Math.max(24, topBackendScore * 64)));
      setWarmth(pct);

      if (pct >= 78 && !solved) {
        setSolved(true);
        const rew = await apiFetch<any>('/api/world/activity', {
          method: 'POST',
          body: {
            destinationId: place.destinationId,
            activityTitle: 'Pinecone Memory Hot-or-Cold',
            summary: `Matched the glowing memory jar "${jar.revealTitle}" by semantic vibe!`,
            coins: 15,
          },
        }).catch(() => null);
        onStatus(
          rew?.cooldownActive
            ? `Glowing match (${pct}%)! You unlocked "${jar.revealTitle}"!`
            : `Glowing match (${pct}%)! Earned +${rew?.earnedCoins ?? 15} Star Coins at Pinecone Library!`,
        );
        await onInventoryUpdated();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ padding: 16, borderRadius: 18, background: '#FFFFFF', border: `1.5px solid ${place.accentBorder}`, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div>
            <div style={{ fontSize: 15, fontWeight: 800, color: '#171A26' }}>Semantic Hot-or-Cold Memory Jar</div>
            <div style={{ fontSize: 12, color: '#5A6275' }}>
              Guess the hidden memory by vibe! Reach 78%+ semantic warmth to win <CoinValue amount={15} size={12} />.
            </div>
          </div>
          <button
            type="button"
            className="btn-mist"
            style={{ fontSize: 11.5, padding: '5px 10px' }}
            onClick={() => {
              setJarIdx((i) => (i + 1) % PINECONE_MYSTERY_JARS.length);
              setGuess('');
              setWarmth(null);
              setSolved(false);
            }}
          >
            Next Jar
          </button>
        </div>

        <div style={{ padding: 13, borderRadius: 14, background: '#ECF7F7', border: '1px solid #B5E6E3', fontSize: 13.5, color: '#162144', fontWeight: 600 }}>
          Vibe Clue: &quot;{jar.vibeClue}&quot;
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <input
            type="text"
            value={guess}
            onChange={(e) => setGuess(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void handleSenseVibe();
            }}
            placeholder="Describe what place or feeling this reminds you of..."
            style={{ flex: 1, padding: '9px 12px', borderRadius: 12, border: '1.5px solid #CBD5E1', fontSize: 13 }}
          />
          <button
            type="button"
            disabled={busy || !guess.trim()}
            onClick={() => void handleSenseVibe()}
            style={{
              padding: '9px 16px',
              borderRadius: 12,
              border: 'none',
              background: place.accentColor,
              color: '#FFFFFF',
              fontSize: 13,
              fontWeight: 700,
              cursor: busy ? 'wait' : 'pointer',
            }}
          >
            {busy ? 'Sensing...' : 'Sense Vibe'}
          </button>
        </div>

        {warmth !== null && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 800 }}>
              <span>{warmth >= 78 ? 'Glowing Match!' : warmth >= 50 ? 'Getting Warm!' : 'Chilly, try another vibe!'}</span>
              <span>{warmth}%</span>
            </div>
            <div style={{ height: 9, borderRadius: 999, background: '#E2E8F0', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${warmth}%`,
                  height: '100%',
                  background: warmth >= 78 ? '#16A34A' : warmth >= 50 ? '#F59E0B' : '#3B82F6',
                  transition: 'width 260ms ease',
                }}
              />
            </div>
          </div>
        )}

        {solved && (
          <div style={{ padding: 12, borderRadius: 13, background: '#ECFDF3', border: '1px solid #BBF7D0', fontSize: 12.5, color: '#14532D' }}>
            <strong>{jar.revealTitle}:</strong> {jar.fact}
          </div>
        )}

        {liveHits.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>
              Related Memories &amp; Village Rumors Retrieved
            </div>
            {liveHits.map((h, i) => (
              <div key={i} style={{ fontSize: 12, color: '#334155', background: '#F8FAFC', padding: '7px 10px', borderRadius: 10 }}>
                {h.owner ? <strong>{h.owner}: </strong> : null}
                {h.summary}
              </div>
            ))}
          </div>
        )}
      </div>

      {kindred.length > 0 && (
        <div style={{ padding: 14, borderRadius: 18, background: '#F8FAFC', border: '1px solid #E2E8F0' }}>
          <div style={{ fontSize: 13.5, fontWeight: 800, color: '#171A26', marginBottom: 8 }}>
            Kindred Spirits Matching {companionName}&apos;s Vibes
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 8 }}>
            {kindred.map((km) => (
              <div key={km.companionId} style={{ padding: 10, borderRadius: 12, background: '#FFFFFF', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                  <strong>{km.companionName}</strong>
                  <span style={{ color: '#166534', fontWeight: 800 }}>{km.compatibilityScore}%</span>
                </div>
                <div style={{ fontSize: 11.5, color: '#64748B' }}>@{km.ownerUsername}</div>
                {!km.isFriend ? (
                  <button
                    type="button"
                    className="btn-mist"
                    style={{ fontSize: 11.5, padding: '5px 8px' }}
                    onClick={async () => {
                      await apiFetch('/api/friends/requests', { method: 'POST', body: { targetCompanionId: km.companionId } }).catch(() => {});
                      setKindred((prev) => prev.map((x) => (x.companionId === km.companionId ? { ...x, isFriend: true } : x)));
                      onStatus(`Sent friend request to @${km.ownerUsername}!`);
                    }}
                  >
                    Add Friend
                  </button>
                ) : (
                  <span style={{ fontSize: 11, fontWeight: 700, color: '#166534' }}>Friend</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 3. DEEPGRAM STARLIGHT RADIO PLAY ROOM: Pet Mad-Libs DJ + Live Voice Shoutout
// ============================================================================
const RADIO_PROMPTS = [
  'Hello Starlight Village, keep it cozy!',
  'Good vibes from Starlight Arcade!',
  'Time for snacks and sunny adventures!',
];

export const DeepgramPlayRoom: React.FC<{
  place: PartnerPlaceSpec;
  companionName: string;
  speciesSlug: string;
  apiFetch: ApiFetchFn;
  onStatus: (msg: string) => void;
  onInventoryUpdated: () => Promise<void> | void;
}> = ({ place, companionName, speciesSlug, apiFetch, onStatus, onInventoryUpdated }) => {
  const [snackWord, setSnackWord] = useState('Honey Pancakes');
  const [placeWord, setPlaceWord] = useState('Mosslight Forest');
  const [vibeWord, setVibeWord] = useState('extra sparkly');
  const [onAir, setOnAir] = useState(false);
  const [promptIdx, setPromptIdx] = useState(0);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [heardLine, setHeardLine] = useState<string | null>(null);
  const recRef = useRef<ActiveVoiceRecorder | null>(null);

  useEffect(() => () => recRef.current?.cancel(), []);

  const madLibsScript = `Welcome back to Starlight Radio! This is DJ ${companionName} reminding everyone to grab some ${snackWord} before heading out to ${placeWord}. Today's village forecast is looking ${vibeWord}!`;

  const handleBroadcastAd = async () => {
    setBusy(true);
    setOnAir(true);
    try {
      const res = await apiFetch<SpeakResponsePayload>('/api/voice/speak', {
        method: 'POST',
        body: { text: madLibsScript, speciesSlug, emotion: 'excited' },
      });
      onStatus(`ON AIR: DJ ${companionName} is broadcasting live!`);
      await playModeledCompanionSpeech(res, madLibsScript, () => setOnAir(false), `DJ ${companionName}`);
    } catch (err: any) {
      setOnAir(false);
      onStatus(err?.message ?? 'Studio broadcast paused right now.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleShoutout = async () => {
    if (recording && recRef.current) {
      setRecording(false);
      setBusy(true);
      try {
        const audio = await recRef.current.stop();
        recRef.current = null;
        if (!audio) {
          onStatus('No audio caught. Tap Speak, say the line clearly, then tap Send.');
          return;
        }
        const stt = await apiFetch<any>('/api/voice/transcribe', {
          method: 'POST',
          body: { audioBase64: audio.audioBase64, mimeType: audio.mimeType, language: 'multi' },
        });
        const spoken = String(stt?.transcript ?? '').trim();
        setHeardLine(spoken || '(no speech detected)');
        if (spoken.length >= 4) {
          const rew = await apiFetch<any>('/api/world/activity', {
            method: 'POST',
            body: {
              destinationId: place.destinationId,
              activityTitle: 'Deepgram On-Air Shoutout',
              summary: `Broadcasted live on Starlight Radio: "${spoken.slice(0, 80)}"`,
              coins: 15,
            },
          }).catch(() => null);
          onStatus(
            rew?.cooldownActive
              ? `Live shoutout heard: "${spoken}"!`
              : `Live shoutout aired! Earned +${rew?.earnedCoins ?? 15} Star Coins at Starlight Radio!`,
          );
          setPromptIdx((i) => (i + 1) % RADIO_PROMPTS.length);
          await onInventoryUpdated();
        }
      } finally {
        setBusy(false);
      }
      return;
    }

    try {
      stopCompanionSpeech();
      recRef.current = await startMicRecorder();
      setRecording(true);
    } catch {
      onStatus('Allow microphone access to record a live Starlight Radio shoutout.');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Mad-Libs Live DJ Ad */}
      <div style={{ padding: 16, borderRadius: 18, background: '#FFFFFF', border: `1.5px solid ${place.accentBorder}`, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: 15, fontWeight: 800, color: '#171A26' }}>DJ {companionName}&apos;s Mad-Libs Broadcast</div>
          <span style={{ fontSize: 11, fontWeight: 800, padding: '3px 9px', borderRadius: 999, background: onAir ? '#EF4444' : '#E6FBF7', color: onAir ? '#FFFFFF' : place.accentColor }}>
            {onAir ? 'ON AIR' : 'STUDIO READY'}
          </span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
          <div>
            <label style={{ fontSize: 11, fontWeight: 800, color: '#64748B' }}>Favorite Snack</label>
            <input type="text" value={snackWord} onChange={(e) => setSnackWord(e.target.value)} maxLength={28} style={{ width: '100%', boxSizing: 'border-box', padding: '7px 10px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 12.5, marginTop: 3 }} />
          </div>
          <div>
            <label style={{ fontSize: 11, fontWeight: 800, color: '#64748B' }}>Hangout Spot</label>
            <input type="text" value={placeWord} onChange={(e) => setPlaceWord(e.target.value)} maxLength={28} style={{ width: '100%', boxSizing: 'border-box', padding: '7px 10px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 12.5, marginTop: 3 }} />
          </div>
          <div>
            <label style={{ fontSize: 11, fontWeight: 800, color: '#64748B' }}>Today&apos;s Vibe</label>
            <input type="text" value={vibeWord} onChange={(e) => setVibeWord(e.target.value)} maxLength={28} style={{ width: '100%', boxSizing: 'border-box', padding: '7px 10px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 12.5, marginTop: 3 }} />
          </div>
        </div>
        <div style={{ fontSize: 12.5, color: '#334155', background: '#F8FAFC', padding: '10px 12px', borderRadius: 12, fontStyle: 'italic' }}>
          &quot;{madLibsScript}&quot;
        </div>
        <div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleBroadcastAd()}
            style={{
              padding: '9px 16px',
              borderRadius: 12,
              border: 'none',
              background: place.accentColor,
              color: '#FFFFFF',
              fontSize: 13,
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              cursor: 'pointer',
            }}
          >
            <VolumeOnIcon size={15} />
            <span>{onAir ? 'Broadcasting...' : `Hear DJ ${companionName} On Air`}</span>
          </button>
        </div>
      </div>

      {/* Live Mic Voice Shoutout */}
      <div style={{ padding: 15, borderRadius: 18, background: '#F8FAFC', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontSize: 14, fontWeight: 800, color: '#171A26' }}>
          On-Air Mic Challenge (Earn <CoinValue amount={15} size={12} />)
        </div>
        <div style={{ fontSize: 12.5, color: '#475569' }}>
          Speak this radio cue live (any language works with Deepgram Nova-3): <strong>&quot;{RADIO_PROMPTS[promptIdx]}&quot;</strong>
        </div>
        <div>
          <button
            type="button"
            disabled={busy && !recording}
            onClick={() => void handleToggleShoutout()}
            style={{
              padding: '9px 15px',
              borderRadius: 12,
              border: 'none',
              background: recording ? '#DC2626' : '#111114',
              color: '#FFFFFF',
              fontSize: 12.5,
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              cursor: 'pointer',
            }}
          >
            <MicIcon size={15} />
            <span>{recording ? 'Stop & Air Shoutout' : 'Record Live Shoutout'}</span>
          </button>
        </div>
        {heardLine && (
          <div style={{ fontSize: 12, color: '#0F5146', background: '#E6FBF7', padding: '8px 10px', borderRadius: 10 }}>
            <strong>Deepgram heard:</strong> &quot;{heardLine}&quot;
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 4. FLY.IO SKYPORT PLAY ROOM: Global Edge Balloon Dispatch
// ============================================================================
const FLY_REGIONS = [
  { code: 'iad', label: 'Virginia (iad)', region: 'North America' },
  { code: 'lhr', label: 'London (lhr)', region: 'UK / Europe' },
  { code: 'fra', label: 'Frankfurt (fra)', region: 'Central Europe' },
  { code: 'nrt', label: 'Tokyo (nrt)', region: 'East Asia' },
  { code: 'syd', label: 'Sydney (syd)', region: 'Oceania' },
] as const;

const FLY_DISPATCH_POOL = [
  { city: 'Shibuya, Japan', best: 'nrt', lowMs: 12 },
  { city: 'Camden, United Kingdom', best: 'lhr', lowMs: 11 },
  { city: 'New York City, USA', best: 'iad', lowMs: 14 },
  { city: 'Berlin, Germany', best: 'fra', lowMs: 13 },
  { city: 'Melbourne, Australia', best: 'syd', lowMs: 15 },
];

export const FlyioPlayRoom: React.FC<{
  place: PartnerPlaceSpec;
  companionName: string;
  apiFetch: ApiFetchFn;
  onStatus: (msg: string) => void;
  onInventoryUpdated: () => Promise<void> | void;
}> = ({ place, companionName, apiFetch, onStatus, onInventoryUpdated }) => {
  const [rounds, setRounds] = useState(() => [...FLY_DISPATCH_POOL].sort(() => Math.random() - 0.5));
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [pingMsg, setPingMsg] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const cur = rounds[idx];

  const handleDispatch = async (code: string) => {
    if (!cur || done) return;
    const ok = code === cur.best;
    const nextScore = score + (ok ? 1 : 0);
    setScore(nextScore);
    setPingMsg(
      ok
        ? `Zoom! Balloon Sprite woke in ${code.toUpperCase()} and reached ${cur.city} in ${cur.lowMs}ms!`
        : `Long haul (195ms)! ${cur.best.toUpperCase()} was the closest Fly.io edge region to ${cur.city}.`,
    );
    if (idx + 1 >= rounds.length) {
      setDone(true);
      if (nextScore >= 4) {
        const rew = await apiFetch<any>('/api/world/activity', {
          method: 'POST',
          body: {
            destinationId: place.destinationId,
            activityTitle: 'Fly.io Edge Balloon Dispatch',
            summary: `Dispatched ${nextScore}/5 Sprite balloons with ultra-low edge latency!`,
            coins: 15,
          },
        }).catch(() => null);
        onStatus(
          rew?.cooldownActive
            ? `Edge Dispatch complete (${nextScore}/5)!`
            : `Edge Dispatch ace (${nextScore}/5)! Earned +${rew?.earnedCoins ?? 15} Star Coins!`,
        );
        await onInventoryUpdated();
      }
    } else {
      setIdx((i) => i + 1);
    }
  };

  return (
    <div style={{ padding: 16, borderRadius: 18, background: 'linear-gradient(135deg, #2E1065 0%, #5B21B6 100%)', color: '#FFFFFF', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: 15.5, fontWeight: 800 }}>Global Edge Balloon Dispatch</div>
          <div style={{ fontSize: 12, opacity: 0.88 }}>
            Launch {companionName}&apos;s balloon Sprite from the closest Fly.io region for lowest latency (4/5 wins <CoinValue amount={15} size={12} />).
          </div>
        </div>
        <span style={{ fontSize: 12, fontWeight: 800, padding: '4px 10px', borderRadius: 999, background: 'rgba(255,255,255,0.18)' }}>
          {Math.min(idx + (done ? 0 : 1), rounds.length)}/{rounds.length} · Score {score}
        </span>
      </div>

      {!done && cur ? (
        <>
          <div style={{ padding: 14, borderRadius: 14, background: 'rgba(255,255,255,0.14)', fontSize: 14, fontWeight: 700 }}>
            Incoming Traveler Request from: <span style={{ color: '#FDE68A' }}>{cur.city}</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
            {FLY_REGIONS.map((r) => (
              <button
                key={r.code}
                type="button"
                onClick={() => void handleDispatch(r.code)}
                style={{
                  padding: '10px 10px',
                  borderRadius: 12,
                  border: '1px solid rgba(255,255,255,0.28)',
                  background: 'rgba(255,255,255,0.12)',
                  color: '#FFFFFF',
                  fontSize: 12.5,
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                {r.label}
              </button>
            ))}
          </div>
        </>
      ) : (
        <div style={{ padding: 14, borderRadius: 14, background: 'rgba(255,255,255,0.14)', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 14, fontWeight: 800 }}>Flight Shift Complete! ({score}/5 ultra-fast routes)</div>
          <div style={{ fontSize: 12.5, opacity: 0.92 }}>
            <strong>Fly.io Fun Fact:</strong> Fly.io runs Firecracker microVMs and persistent Sprites in 30+ edge cities so apps and companions wake right next to players everywhere.
          </div>
          <div>
            <button
              type="button"
              onClick={() => {
                setRounds([...FLY_DISPATCH_POOL].sort(() => Math.random() - 0.5));
                setIdx(0);
                setScore(0);
                setDone(false);
                setPingMsg(null);
              }}
              style={{ padding: '8px 14px', borderRadius: 10, border: 'none', background: '#FFFFFF', color: '#4C1D95', fontSize: 12.5, fontWeight: 800, cursor: 'pointer' }}
            >
              Fly Again
            </button>
          </div>
        </div>
      )}

      {pingMsg && <div style={{ fontSize: 12.5, color: '#FDE68A', fontWeight: 700 }}>{pingMsg}</div>}
    </div>
  );
};

// ============================================================================
// 5. WORKOS GATEHOUSE PLAY ROOM: Gatekeeper Passport Check + Stamp Own Passport
// ============================================================================
const WORKOS_TRAVELERS = [
  { name: 'Pip the Fox', seal: 'Verified AuthKit Seal', expiry: 'Valid through 2027', scope: 'companion:care, memory:own', valid: true, reason: 'Valid scoped pass!' },
  { name: 'Sneaky Raccoon', seal: 'Missing Org Signature', expiry: 'Expired 2024', scope: 'admin:delete_all_houses', valid: false, reason: 'Expired pass requesting dangerous admin scope!' },
  { name: 'Clover Bunny', seal: 'Verified SAML SSO', expiry: 'Valid through 2027', scope: 'world:explore, diary:read', valid: true, reason: 'Clean verified SSO pass!' },
  { name: 'Mystery Crow', seal: 'Tampered Seal', expiry: 'Valid through 2027', scope: 'secret_keys:export_raw', valid: false, reason: 'Tampered seal trying to grab raw keys!' },
  { name: 'Bramble Bear', seal: 'Verified Passkey Seal', expiry: 'Valid through 2027', scope: 'friends:visit, bazaar:trade', valid: true, reason: 'Authentic Passkey pass!' },
];

export const WorkosPlayRoom: React.FC<{
  place: PartnerPlaceSpec;
  companionName: string;
  visitedDestinations: string[];
  apiFetch: ApiFetchFn;
  onStatus: (msg: string) => void;
  onInventoryUpdated: () => Promise<void> | void;
}> = ({ place, companionName, visitedDestinations, apiFetch, onStatus, onInventoryUpdated }) => {
  const [queue, setQueue] = useState(() => [...WORKOS_TRAVELERS].sort(() => Math.random() - 0.5));
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [stamped, setStamped] = useState(false);

  const cur = queue[idx];

  const handleDecision = async (approve: boolean) => {
    if (!cur || done) return;
    const correct = approve === cur.valid;
    const nextScore = score + (correct ? 1 : 0);
    setScore(nextScore);
    setNote(correct ? `Spot on! ${cur.reason}` : `Careful! ${cur.reason}`);

    if (idx + 1 >= queue.length) {
      setDone(true);
      if (nextScore >= 4) {
        const rew = await apiFetch<any>('/api/world/activity', {
          method: 'POST',
          body: {
            destinationId: place.destinationId,
            activityTitle: 'WorkOS Gatekeeper Passport Check',
            summary: `Inspected ${nextScore}/5 traveler passes accurately at the Sanctuary Gatehouse!`,
            coins: 15,
          },
        }).catch(() => null);
        onStatus(
          rew?.cooldownActive
            ? `Gatekeeper shift complete (${nextScore}/5)!`
            : `Sharp Gatekeeper (${nextScore}/5)! Earned +${rew?.earnedCoins ?? 15} Star Coins!`,
        );
        await onInventoryUpdated();
      }
    } else {
      setIdx((i) => i + 1);
    }
  };

  const stampCount = useMemo(() => Math.max(1, visitedDestinations.length), [visitedDestinations.length]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ padding: 16, borderRadius: 18, background: '#FFFFFF', border: `1.5px solid ${place.accentBorder}`, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 15, fontWeight: 800, color: '#171A26' }}>Gatekeeper Passport Check</div>
            <div style={{ fontSize: 12, color: '#5A6275' }}>
              Inspect 5 traveler passes: welcome verified least-privilege passes and turn away expired or tampered ones (4/5 wins <CoinValue amount={15} size={12} />).
            </div>
          </div>
          <span style={{ fontSize: 12, fontWeight: 800, padding: '4px 10px', borderRadius: 999, background: place.accentSoft, color: place.accentColor }}>
            {Math.min(idx + (done ? 0 : 1), queue.length)}/{queue.length} · Score {score}
          </span>
        </div>

        {!done && cur ? (
          <>
            <div style={{ padding: 14, borderRadius: 14, background: '#F8FAFC', border: '1.5px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ fontSize: 14.5, fontWeight: 900, color: '#0F172A' }}>{cur.name}</div>
              <div style={{ fontSize: 12.5, color: '#334155' }}><strong>Seal:</strong> {cur.seal}</div>
              <div style={{ fontSize: 12.5, color: '#334155' }}><strong>Status:</strong> {cur.expiry}</div>
              <div style={{ fontSize: 12, color: '#475569', fontFamily: 'ui-monospace, monospace' }}><strong>Scope:</strong> {cur.scope}</div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                onClick={() => void handleDecision(true)}
                style={{ flex: 1, padding: '10px 12px', borderRadius: 12, border: 'none', background: '#16A34A', color: '#FFFFFF', fontSize: 13, fontWeight: 800, cursor: 'pointer' }}
              >
                Stamp &amp; Welcome
              </button>
              <button
                type="button"
                onClick={() => void handleDecision(false)}
                style={{ flex: 1, padding: '10px 12px', borderRadius: 12, border: 'none', background: '#DC2626', color: '#FFFFFF', fontSize: 13, fontWeight: 800, cursor: 'pointer' }}
              >
                Politely Turn Away
              </button>
            </div>
          </>
        ) : (
          <div style={{ padding: 14, borderRadius: 14, background: '#ECFDF3', border: '1px solid #BBF7D0', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 14, fontWeight: 800, color: '#14532D' }}>Gatehouse Shift Done! ({score}/5 right calls)</div>
            <div style={{ fontSize: 12.5, color: '#1E293B' }}>
              <strong>WorkOS Fun Fact:</strong> WorkOS AuthKit &amp; Delegated Agent Auth keep apps safe by enforcing verified identities, scoped least-privilege tokens, and Audit Logs.
            </div>
            <div>
              <button
                type="button"
                className="btn-black"
                style={{ padding: '8px 14px', fontSize: 12.5 }}
                onClick={() => {
                  setQueue([...WORKOS_TRAVELERS].sort(() => Math.random() - 0.5));
                  setIdx(0);
                  setScore(0);
                  setDone(false);
                  setNote(null);
                }}
              >
                Play Another Shift
              </button>
            </div>
          </div>
        )}
        {note && <div style={{ fontSize: 12, fontWeight: 700, color: place.accentColor }}>{note}</div>}
      </div>

      {/* Stamp Your Own Travel Passport */}
      <div style={{ padding: 14, borderRadius: 18, background: '#F8FAFC', border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: 13.5, fontWeight: 800, color: '#171A26' }}>{companionName}&apos;s Travel Passport</div>
          <div style={{ fontSize: 12, color: '#64748B' }}>{stampCount} world stamp{stampCount === 1 ? '' : 's'} collected · Verified by WorkOS</div>
        </div>
        <button
          type="button"
          className={stamped ? 'btn-mist' : 'btn-black'}
          style={{ padding: '8px 14px', fontSize: 12.5 }}
          onClick={async () => {
            await apiFetch('/api/security/workos/verify-delegation', { method: 'POST', body: {} }).catch(() => {});
            setStamped(true);
            onStatus(`Golden Seal stamped on ${companionName}'s Sanctuary Passport!`);
          }}
        >
          {stamped ? 'Passport Sealed' : 'Stamp Golden Seal'}
        </button>
      </div>
    </div>
  );
};
