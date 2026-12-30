import React, { useMemo, useState } from 'react';
import type { PartnerPlaceSpec } from '../partner-worlds.constants.ts';
import type { ApiFetchFn } from '../partners.types.ts';
import { CoinValue, LockIcon, SparkleIcon } from '../../../shared/components/UiIcons.tsx';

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

