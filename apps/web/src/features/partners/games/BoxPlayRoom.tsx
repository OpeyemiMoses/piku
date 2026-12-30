import React, { useState } from 'react';
import type { PartnerPlaceSpec } from '../partner-worlds.constants.ts';
import type { ApiFetchFn } from '../partners.types.ts';
import { CoinValue, SparkleIcon } from '../../../shared/components/UiIcons.tsx';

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

