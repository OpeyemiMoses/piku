import React, { useState } from 'react';
import type { PartnerPlaceSpec } from '../partner-worlds.constants.ts';
import type { ApiFetchFn } from '../partners.types.ts';
import { CoinValue, SparkleIcon } from '../../../shared/components/UiIcons.tsx';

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

