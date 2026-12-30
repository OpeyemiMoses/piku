import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { apiFetch } from '../../shared/lib/api-client.ts';
import { PikuLogoMark } from '../../shared/components/PikuLogoMark.tsx';
import { pikuSfx } from '../../shared/lib/audio-engine.ts';

export interface UsernameSetupModalProps {
  token: string;
  displayName?: string;
  onClaimed: (username: string) => void;
}

type CheckState =
  | { status: 'idle'; message: string }
  | { status: 'checking'; message: string }
  | { status: 'available'; normalized: string; message: string }
  | { status: 'unavailable'; message: string };

export const UsernameSetupModal: React.FC<UsernameSetupModalProps> = ({
  token,
  displayName,
  onClaimed,
}) => {
  const [draft, setDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [check, setCheck] = useState<CheckState>({
    status: 'idle',
    message: '3 to 20 lowercase letters, numbers, or underscores.',
  });

  const normalizedDraft = draft
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();

  // Live debounced uniqueness check against PostgreSQL
  useEffect(() => {
    setErrorMsg(null);
    if (!normalizedDraft) {
      setCheck({
        status: 'idle',
        message: '3 to 20 lowercase letters, numbers, or underscores.',
      });
      return;
    }
    if (!/^[a-z0-9_]{3,20}$/.test(normalizedDraft)) {
      setCheck({
        status: 'unavailable',
        message: 'Use 3 to 20 lowercase letters, numbers, or underscores (no spaces).',
      });
      return;
    }

    let cancelled = false;
    setCheck({ status: 'checking', message: `Checking @${normalizedDraft}...` });
    const timer = window.setTimeout(async () => {
      try {
        const res: any = await apiFetch(
          `/api/account/username/check?username=${encodeURIComponent(normalizedDraft)}`,
          { token },
        );
        if (cancelled) return;
        if (res?.available) {
          setCheck({
            status: 'available',
            normalized: String(res.normalized ?? normalizedDraft),
            message: `@${String(res.normalized ?? normalizedDraft)} is available!`,
          });
        } else {
          setCheck({
            status: 'unavailable',
            message: String(res?.message || `@${normalizedDraft} is already taken. Try another!`),
          });
        }
      } catch {
        if (!cancelled) {
          setCheck({ status: 'idle', message: 'Press Claim Username to verify availability.' });
        }
      }
    }, 260);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [normalizedDraft, token]);

  const canSubmit =
    !submitting &&
    /^[a-z0-9_]{3,20}$/.test(normalizedDraft) &&
    check.status !== 'unavailable' &&
    check.status !== 'checking';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res: any = await apiFetch('/api/account/username', {
        method: 'PATCH',
        token,
        body: { username: normalizedDraft },
      });
      pikuSfx.sparkle();
      onClaimed(String(res?.username ?? normalizedDraft));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'That username could not be claimed. Try another.');
    } finally {
      setSubmitting(false);
    }
  };

  // Strictly non-dismissible: no close button, no backdrop click dismiss, no Escape dismiss
  const modalNode = (
    <div
      className="modal-backdrop"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10070,
        background: 'rgba(10, 22, 40, 0.64)',
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 18,
      }}
    >
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="piku-username-setup-title"
        style={{
          width: '100%',
          maxWidth: 430,
          padding: 26,
          borderRadius: 28,
          background: '#ffffff',
          boxShadow: '0 28px 80px rgba(8, 22, 44, 0.36)',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 8 }}>
          <div style={{ borderRadius: 14, boxShadow: '0 8px 20px rgba(17, 17, 20, 0.14)' }}>
            <PikuLogoMark size={46} />
          </div>
          <div className="section-kicker" style={{ marginBottom: 0 }}>
            Welcome{displayName ? `, ${displayName}` : ''}
          </div>
          <h2 id="piku-username-setup-title" className="section-heading" style={{ margin: 0, fontSize: 22 }}>
            Pick your unique username
          </h2>
          <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: '#64748b', maxWidth: 330 }}>
            Your starter egg is waiting! Choose a unique handle so friends can find you, visit your home, chat, and trade with you.
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: 12, fontWeight: 800, color: '#334155' }}>Username</span>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <span
                style={{
                  position: 'absolute',
                  left: 14,
                  fontSize: 15,
                  fontWeight: 800,
                  color: '#64748b',
                  pointerEvents: 'none',
                }}
              >
                @
              </span>
              <input
                className="piku-input"
                style={{ paddingLeft: 32, height: 48, fontSize: 15, fontWeight: 700 }}
                value={draft}
                onChange={(e) => setDraft(e.target.value.replace(/[^a-zA-Z0-9_]/g, '').toLowerCase())}
                placeholder="your_handle"
                maxLength={20}
                autoComplete="username"
                autoFocus
                disabled={submitting}
                required
              />
            </div>
          </label>

          <div
            style={{
              fontSize: 12,
              fontWeight: 700,
              padding: '7px 11px',
              borderRadius: 11,
              background:
                check.status === 'available'
                  ? '#ecfdf5'
                  : check.status === 'unavailable'
                    ? '#fff1f2'
                    : '#f8fafc',
              color:
                check.status === 'available'
                  ? '#047857'
                  : check.status === 'unavailable'
                    ? '#be123c'
                    : '#64748b',
              border:
                check.status === 'available'
                  ? '1px solid #a7f3d0'
                  : check.status === 'unavailable'
                    ? '1px solid #fecdd3'
                    : '1px solid #e2e8f0',
            }}
          >
            {check.message}
          </div>

          {errorMsg && (
            <div
              style={{
                fontSize: 12,
                fontWeight: 700,
                padding: '8px 11px',
                borderRadius: 11,
                background: '#fff1f2',
                color: '#be123c',
                border: '1px solid #fecdd3',
              }}
            >
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            className="btn-black"
            style={{
              width: '100%',
              height: 50,
              borderRadius: 999,
              fontSize: 15,
              fontWeight: 800,
              marginTop: 4,
              opacity: canSubmit ? 1 : 0.5,
              cursor: canSubmit ? 'pointer' : 'not-allowed',
            }}
            disabled={!canSubmit}
          >
            {submitting ? 'Saving Username...' : 'Claim Username & Continue'}
          </button>
        </form>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};
