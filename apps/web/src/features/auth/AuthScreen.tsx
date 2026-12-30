import React from 'react';
import { PikuLogoMark } from '../../shared/components/PikuLogoMark.tsx';
import { ThreeMeadowHero } from '../stage/ThreeMeadowHero.tsx';

export interface AuthScreenProps {
  token: string | null;
  notice: { text: string; error?: boolean } | null;
  authModalOpen: boolean;
  authMode: 'register' | 'login';
  displayName: string;
  email: string;
  password: string;
  busy: boolean;
  workosAuthKitUrl?: string | null;
  onWorkosSignIn?: () => void;
  onShowNotice: (text: string, error?: boolean) => void;
  onCloseMeadowPreview: () => void;
  onOpenAuthModal: (mode: 'register' | 'login') => void;
  onCloseAuthModal: () => void;
  onChangeAuthMode: (mode: 'register' | 'login') => void;
  onChangeDisplayName: (value: string) => void;
  onChangeEmail: (value: string) => void;
  onChangePassword: (value: string) => void;
  onSubmitAuth: (e: React.FormEvent) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  token,
  notice,
  authModalOpen,
  authMode,
  displayName,
  email,
  password,
  busy,
  workosAuthKitUrl = null,
  onWorkosSignIn,
  onShowNotice,
  onCloseMeadowPreview,
  onOpenAuthModal,
  onCloseAuthModal,
  onChangeAuthMode,
  onChangeDisplayName,
  onChangeEmail,
  onChangePassword,
  onSubmitAuth,
}) => {
  return (
    <div className="landing-root">
      {notice && (
        <div className={`dynamic-toast ${notice.error ? 'error' : ''}`}>
          <span className="dot" />
          <span>{notice.text}</span>
        </div>
      )}

      <ThreeMeadowHero onPetTap={(line) => onShowNotice(line)} />

      <div className="landing-overlay">
        <div className="landing-header">
          <div
            style={{
              padding: 6,
              borderRadius: 22,
              background: 'rgba(255, 255, 255, 0.72)',
              backdropFilter: 'blur(12px)',
              boxShadow: '0 10px 30px rgba(17, 17, 20, 0.14)',
              marginBottom: 4,
            }}
          >
            <PikuLogoMark size={58} />
          </div>
          <h1 className="landing-title">PIKU</h1>
          <p className="landing-subtitle">A little life of its own.</p>
        </div>

        <div className="landing-footer">
          <button
            className="btn-fantasy-start"
            onClick={() => {
              if (token) {
                onCloseMeadowPreview();
              } else {
                onOpenAuthModal('register');
              }
            }}
          >
            <span>✦</span>
            <span>{token ? 'ENTER SANCTUARY' : 'START'}</span>
            <span>✦</span>
          </button>
          {!token && (
            <button
              className="landing-signin-link"
              onClick={() => onOpenAuthModal('login')}
            >
              Already have a Piku? <span>Sign in</span>
            </button>
          )}
        </div>
      </div>

      {authModalOpen && !token && (
        <div className="modal-backdrop" onClick={onCloseAuthModal}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <button className="icon-circle modal-close" onClick={onCloseAuthModal} aria-label="Close">
              ✕
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <PikuLogoMark size={38} />
              <div>
                <div className="section-kicker" style={{ marginBottom: 0 }}>Welcome to PIKU</div>
                <div style={{ fontSize: 11.5, color: 'var(--muted)', fontWeight: 700 }}>A little life of its own</div>
              </div>
            </div>
            <h2 className="section-heading" style={{ fontSize: 24, marginBottom: 6 }}>
              {authMode === 'register' ? 'Receive your starter egg' : 'Welcome back'}
            </h2>
            <p style={{ margin: '0 0 18px', fontSize: 13, color: 'var(--muted)', fontWeight: 500 }}>
              Your companion gets its own persistent Fly.io Sprite and develops a life of its own.
            </p>

            <div className="seg-pills" style={{ marginBottom: 16 }}>
              <button
                type="button"
                className={`seg-pill ${authMode === 'register' ? 'active' : ''}`}
                onClick={() => onChangeAuthMode('register')}
              >
                Receive an Egg
              </button>
              <button
                type="button"
                className={`seg-pill ${authMode === 'login' ? 'active' : ''}`}
                onClick={() => onChangeAuthMode('login')}
              >
                Sign In
              </button>
            </div>

            <form onSubmit={onSubmitAuth} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {authMode === 'register' && (
                <input
                  className="piku-input"
                  placeholder="Your name"
                  value={displayName}
                  onChange={(e) => onChangeDisplayName(e.target.value)}
                  required
                />
              )}
              <input
                className="piku-input"
                type="email"
                placeholder="Email address"
                value={email}
                onChange={(e) => onChangeEmail(e.target.value)}
                required
              />
              <input
                className="piku-input"
                type="password"
                placeholder="Password (8+ characters)"
                value={password}
                onChange={(e) => onChangePassword(e.target.value)}
                minLength={8}
                required
              />
              <button className="btn-fantasy-start" disabled={busy} type="submit" style={{ marginTop: 8 }}>
                <span>✦</span>
                <span>{busy ? 'OPENING...' : authMode === 'register' ? 'BEGIN WITH AN EGG' : 'ENTER SANCTUARY'}</span>
                <span>✦</span>
              </button>
            </form>

            {onWorkosSignIn && (
              <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--line)' }}>
                <button
                  type="button"
                  className="btn-mist"
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    fontSize: 13,
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                  }}
                  onClick={onWorkosSignIn}
                >
                  <span>Continue with</span>
                  <img
                    src="/partner-logos/workos.png"
                    alt="WorkOS"
                    style={{ height: 18, width: 'auto', objectFit: 'contain', display: 'block' }}
                  />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
