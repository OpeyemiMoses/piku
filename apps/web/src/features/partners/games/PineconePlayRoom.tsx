import React, { useEffect, useState } from 'react';
import type { PartnerPlaceSpec } from '../partner-worlds.constants.ts';
import type { ApiFetchFn } from '../partners.types.ts';
import { CoinValue, SparkleIcon } from '../../../shared/components/UiIcons.tsx';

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

