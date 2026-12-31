import React, { useEffect, useRef, useState } from 'react';
import { PikuLogoMark } from '../../shared/components/PikuLogoMark.tsx';
import { pikuSfx } from '../../shared/lib/audio-engine.ts';
import { triggerErrorHaptic } from '../../shared/lib/haptics.ts';

export type AuthErrorField = 'displayName' | 'email' | 'password';

export interface AuthFormErrorState {
  message: string;
  fields: AuthErrorField[];
  shakeKey: number;
}

export interface AuthScreenProps {
  token: string | null;
  notice: { text: string; error?: boolean } | null;
  authModalOpen: boolean;
  authMode: 'register' | 'login';
  displayName: string;
  email: string;
  password: string;
  busy: boolean;
  authError?: AuthFormErrorState | null;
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

const LOOP_START_SEC = 1.27;
const LOOP_END_SEC = 5.9;

export const AuthScreen: React.FC<AuthScreenProps> = ({
  token,
  notice,
  authModalOpen,
  authMode,
  displayName,
  email,
  password,
  busy,
  authError = null,
  onCloseMeadowPreview,
  onOpenAuthModal,
  onCloseAuthModal,
  onChangeAuthMode,
  onChangeDisplayName,
  onChangeEmail,
  onChangePassword,
  onSubmitAuth,
  onWorkosSignIn,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const [ctaPressed, setCtaPressed] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [shaking, setShaking] = useState(false);

  // Trigger crisp error haptic + modal horizontal shake whenever auth mismatch occurs
  useEffect(() => {
    if (!authError?.shakeKey) return;
    triggerErrorHaptic();
    setShaking(false);
    const raf = window.requestAnimationFrame(() => {
      if (dialogRef.current) {
        void dialogRef.current.offsetWidth;
      }
      setShaking(true);
    });
    const timer = window.setTimeout(() => setShaking(false), 480);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [authError?.shakeKey]);

  // Seamless intro -> alive loop (peek up once from 0.0s, then loop 1.27s..5.90s gently forever)
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.defaultMuted = true;
    vid.muted = true;

    const tryPlay = () => {
      if (document.visibilityState === 'hidden') return;
      if (vid.paused) {
        const p = vid.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            // Browser may defer until first interaction (e.g. iOS Low Power Mode)
          });
        }
      }
    };

    vid.currentTime = 0;
    tryPlay();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') tryPlay();
    };
    const onFirstGesture = () => {
      tryPlay();
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pageshow', tryPlay);
    window.addEventListener('pointerdown', onFirstGesture, { passive: true });
    window.addEventListener('touchstart', onFirstGesture, { passive: true });

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pageshow', tryPlay);
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('touchstart', onFirstGesture);
    };
  }, []);

  useEffect(() => {
    if (!authModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseAuthModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [authModalOpen, onCloseAuthModal]);

  const handleVideoTimeUpdate = () => {
    const vid = videoRef.current;
    if (!vid || vid.seeking) return;
    if (vid.currentTime >= LOOP_END_SEC) {
      vid.currentTime = LOOP_START_SEC;
      if (vid.paused) {
        void vid.play().catch(() => {});
      }
    }
  };

  const handleVideoSeeked = () => {
    const vid = videoRef.current;
    if (!vid || document.visibilityState === 'hidden') return;
    if (vid.paused) {
      void vid.play().catch(() => {});
    }
  };

  const handleVideoEnded = () => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.currentTime = LOOP_START_SEC;
    void vid.play().catch(() => {});
  };

  const handlePrimaryCta = () => {
    pikuSfx.tap();
    setCtaPressed(true);
    window.setTimeout(() => {
      setCtaPressed(false);
      if (token) {
        onCloseMeadowPreview();
      } else {
        onOpenAuthModal('register');
      }
    }, 150);
  };

  return (
    <div className="piku-launch-root">
      {/* Soft desktop studio ambient glow */}
      <div className="piku-launch-ambient" aria-hidden="true" />

      {notice && (
        <div className={`dynamic-toast ${notice.error ? 'error' : ''}`} style={{ zIndex: 420 }}>
          <span className="dot" />
          <span>{notice.text}</span>
        </div>
      )}

      {/* Responsive Launch Stage: full-bleed 100dvh on mobile, sculpted cinema portrait on desktop */}
      <main className="piku-launch-stage">
        {/* Subtle ambient watermark doodles in upper sky margin */}
        <svg className="piku-launch-doodles" viewBox="0 0 420 220" fill="none" aria-hidden="true">
          <g stroke="#0F2D52" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" opacity="0.11">
            <path d="M44 46 L48 56 L58 60 L48 64 L44 74 L40 64 L30 60 L40 56 Z" />
            <circle cx="112" cy="36" r="8" />
            <path d="M188 28 C184 36, 188 45, 197 46 C191 49, 181 46, 179 38 C177 31, 182 26, 188 28 Z" />
            <path d="M274 34 L277 41 L284 44 L277 47 L274 54 L271 47 L264 44 L271 41 Z" />
            <rect x="342" y="34" width="18" height="22" rx="4" />
            <path d="M347 42 H355 M347 48 H353" />
            <path d="M380 96 C380 88, 392 88, 392 96 C392 104, 380 110, 380 110 C380 110, 368 104, 368 96 C368 88, 380 88, 380 96 Z" />
            <circle cx="34" cy="126" r="6" />
            <path d="M74 102 Q82 94 90 102 Q98 110 90 118 Q82 126 74 118 Q66 110 74 102 Z" />
            <path d="M326 122 L330 130 L338 134 L330 138 L326 146 L322 138 L314 134 L322 130 Z" />
          </g>
        </svg>

        {/* Top minimal brand pill */}
        <header className="piku-launch-brandbar">
          <div className="piku-launch-brandpill">
            <PikuLogoMark size={24} />
            <span>PIKU</span>
          </div>
        </header>

        {/* Hero Yeti Pixar-lit Video */}
        <div className="piku-launch-video-wrap">
          <video
            ref={videoRef}
            className="piku-launch-video"
            src="/brand/piku-launch-yeti.mp4"
            poster="/brand/piku-launch-yeti-poster.jpg"
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            onLoadedData={handleVideoSeeked}
            onCanPlay={handleVideoSeeked}
            onSeeked={handleVideoSeeked}
            onTimeUpdate={handleVideoTimeUpdate}
            onEnded={handleVideoEnded}
          />
        </div>

        {/* Rising Glacial Sapphire Gradient Curtain */}
        <div className="piku-launch-curtain" aria-hidden="true" />

        {/* Lower Editorial Copy & Tactile Controls */}
        <section className="piku-launch-content">
          <div className="piku-launch-copy">
            <h1 className="piku-launch-headline">
              A Little Life,
              <br />
              Of Its Own.
            </h1>
            <p className="piku-launch-subcopy">
              Hatch a companion that lives, explores, and remembers with you.
            </p>
          </div>

          <div className="piku-launch-actions">
            <button
              type="button"
              className={`piku-launch-cta ${ctaPressed ? 'is-pressed' : ''}`}
              onClick={handlePrimaryCta}
            >
              {token ? 'Enter Sanctuary' : 'Get Started'}
            </button>

            {!token && (
              <button
                type="button"
                className="piku-launch-secondary"
                onClick={() => {
                  pikuSfx.tap();
                  onOpenAuthModal('login');
                }}
              >
                I Already Have a Piku
              </button>
            )}
          </div>
        </section>
      </main>

      {/* Redesigned Professional Login & Onboarding Modal */}
      {authModalOpen && !token && (
        <div className="piku-auth-backdrop" onClick={onCloseAuthModal}>
          <div
            ref={dialogRef}
            className={`piku-auth-dialog ${shaking ? 'is-shaking' : ''}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="piku-auth-heading"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="piku-auth-handle" aria-hidden="true" />

            <button
              type="button"
              className="piku-auth-close"
              onClick={onCloseAuthModal}
              aria-label="Close sign in dialog"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>

            <div className="piku-auth-header">
              <div className="piku-auth-logo-wrap">
                <PikuLogoMark size={44} />
              </div>
              <h2 id="piku-auth-heading" className="piku-auth-title">
                {authMode === 'register' ? 'Receive your starter egg' : 'Welcome back'}
              </h2>
              <p className="piku-auth-desc">
                {authMode === 'register'
                  ? 'Create your account to hatch a random companion and start its story.'
                  : 'Sign in to check on your companion, read new diary pages, and explore.'}
              </p>
            </div>

            {/* Smooth iOS Segmented Switcher */}
            <div className="piku-auth-segment" role="tablist" aria-label="Authentication mode">
              <div
                className="piku-auth-segment-thumb"
                style={{ transform: authMode === 'register' ? 'translateX(0%)' : 'translateX(100%)' }}
                aria-hidden="true"
              />
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'register'}
                className={`piku-auth-segment-btn ${authMode === 'register' ? 'active' : ''}`}
                onClick={() => {
                  pikuSfx.tap();
                  onChangeAuthMode('register');
                }}
              >
                New Companion
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'login'}
                className={`piku-auth-segment-btn ${authMode === 'login' ? 'active' : ''}`}
                onClick={() => {
                  pikuSfx.tap();
                  onChangeAuthMode('login');
                }}
              >
                Sign In
              </button>
            </div>

            <form onSubmit={onSubmitAuth} className="piku-auth-form" noValidate>
              {authMode === 'register' && (
                <label className={`piku-auth-field ${authError?.fields.includes('displayName') ? 'has-error' : ''}`}>
                  <span>Your name</span>
                  <input
                    type="text"
                    autoComplete="name"
                    placeholder="Alex"
                    value={displayName}
                    aria-invalid={authError?.fields.includes('displayName') ? 'true' : undefined}
                    onChange={(e) => onChangeDisplayName(e.target.value)}
                    required
                  />
                  {authError?.fields.includes('displayName') && (
                    <span className="piku-auth-field-err" role="alert">{authError.message}</span>
                  )}
                </label>
              )}

              <label className={`piku-auth-field ${authError?.fields.includes('email') ? 'has-error' : ''}`}>
                <span>Email address</span>
                <input
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  aria-invalid={authError?.fields.includes('email') ? 'true' : undefined}
                  onChange={(e) => onChangeEmail(e.target.value)}
                  required
                />
                {authError?.fields.includes('email') && (
                  <span className="piku-auth-field-err" role="alert">{authError.message}</span>
                )}
              </label>

              <label className={`piku-auth-field ${authError?.fields.includes('password') ? 'has-error' : ''}`}>
                <span>Password</span>
                <div className="piku-auth-password-wrap">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={authMode === 'register' ? 'new-password' : 'current-password'}
                    placeholder="At least 8 characters"
                    value={password}
                    aria-invalid={authError?.fields.includes('password') ? 'true' : undefined}
                    onChange={(e) => onChangePassword(e.target.value)}
                    minLength={8}
                    required
                  />
                  <button
                    type="button"
                    className="piku-auth-eye"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
                {authError?.fields.includes('password') && (
                  <span className="piku-auth-field-err" role="alert">{authError.message}</span>
                )}
              </label>

              <button type="submit" className="piku-auth-submit" disabled={busy}>
                {busy
                  ? 'Opening Sanctuary...'
                  : authMode === 'register'
                    ? 'Begin With an Egg'
                    : 'Enter Sanctuary'}
              </button>
            </form>

            {onWorkosSignIn && (
              <>
                <div className="piku-auth-divider">
                  <span>or</span>
                </div>
                <button
                  type="button"
                  className="piku-auth-sso"
                  disabled={busy}
                  onClick={() => {
                    pikuSfx.tap();
                    onWorkosSignIn();
                  }}
                >
                  <span>Continue with</span>
                  <img src="/partner-logos/workos.png" alt="WorkOS" />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
