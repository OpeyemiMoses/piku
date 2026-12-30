import React, { useEffect, useState } from 'react';
import type { PartnerPlaceSpec } from './partner-worlds.constants.ts';
import type { ApiFetchFn, VaultStatePayload } from './partners.types.ts';
import { LockIcon, SparkleIcon } from '../../shared/components/UiIcons.tsx';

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
        <div style={{ flex: '1 1 180px', minWidth: 0 }}>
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

