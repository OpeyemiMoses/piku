import React, { useState } from 'react';
import { createPortal } from 'react-dom';

export interface AccountSettingsState {
  presenceVisibility: 'public' | 'friends' | 'private';
  notificationsEnabled: boolean;
  diaryNotifications: boolean;
  socialNotifications: boolean;
}

export interface WorkosSecuritySummary {
  configured: boolean;
  authProvider: 'local' | 'workos_authkit';
  blueprintId: string;
  spriteId: string;
  auditCount: number;
}

interface SettingsModalProps {
  userEmail: string;
  displayName: string;
  username?: string;
  companionName: string;
  petHandle?: string;
  settings: AccountSettingsState;
  workosSummary?: WorkosSecuritySummary | null;
  sfxEnabled: boolean;
  sfxVolume: number;
  ambienceEnabled: boolean;
  ambienceVolume: number;
  busy: boolean;
  onToggleSfx: (next: boolean) => void;
  onChangeSfxVolume: (vol: number) => void;
  onToggleAmbience: (next: boolean) => void;
  onChangeAmbienceVolume: (vol: number) => void;
  onSaveSettings: (next: AccountSettingsState) => Promise<void>;
  onRenameCompanion?: (nextName: string) => Promise<void>;
  onUpdateUsername?: (nextUsername: string) => Promise<void>;
  onExportData: () => void;
  onDeleteAccount: () => Promise<void>;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  userEmail,
  displayName,
  username,
  companionName,
  settings,
  workosSummary = null,
  sfxEnabled,
  sfxVolume,
  ambienceEnabled,
  ambienceVolume,
  busy,
  onToggleSfx,
  onChangeSfxVolume,
  onToggleAmbience,
  onChangeAmbienceVolume,
  onSaveSettings,
  onRenameCompanion,
  onUpdateUsername,
  onExportData,
  onDeleteAccount,
  onClose,
}) => {
  const [visibility, setVisibility] = useState<AccountSettingsState['presenceVisibility']>(settings.presenceVisibility);
  const [notifAll, setNotifAll] = useState(settings.notificationsEnabled);
  const [notifDiary, setNotifDiary] = useState(settings.diaryNotifications);
  const [notifSocial, setNotifSocial] = useState(settings.socialNotifications);
  const [renameDraft, setRenameDraft] = useState(companionName);
  const [usernameDraft, setUsernameDraft] = useState(username ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);

  return createPortal(
    <div className="modal-backdrop" style={{ zIndex: 9999 }} onClick={onClose}>
      <div className="modal-sheet catchup-sheet" onClick={(e) => e.stopPropagation()}>
        <button className="icon-circle modal-close" onClick={onClose} aria-label="Close">
          ✕
        </button>

        <div className="section-kicker">Account & Sanctuary Preferences</div>
        <h2 className="section-heading" style={{ fontSize: 22, marginBottom: 4 }}>
          Settings & Privacy
        </h2>
        <p style={{ margin: '0 0 16px', fontSize: 12.5, color: 'var(--muted)', fontWeight: 600 }}>
          {displayName} ({username ? `@${username}` : userEmail}) · Companion: <b>{companionName}</b>
        </p>

        {/* Clean Owner @username Handle */}
        {onUpdateUsername && (
          <div className="settings-block" style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 4 }}>✨ Your Owner Handle (@username)</div>
            <div style={{ fontSize: 11.5, color: 'var(--muted)', marginBottom: 8 }}>
              Friends search and add you cleanly with <b>@{username || 'yourhandle'}</b> (3 to 20 lowercase letters, numbers, or underscores).
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="text"
                className="piku-input"
                maxLength={20}
                value={usernameDraft}
                onChange={(e) => setUsernameDraft(e.target.value.replace(/[^a-zA-Z0-9_@]/g, '').replace(/^@+/, '').toLowerCase())}
                placeholder="your_username"
                style={{ flex: 1, padding: '8px 12px', fontSize: 13 }}
              />
              <button
                type="button"
                className="btn-black"
                disabled={busy || usernameDraft.trim().length < 3 || usernameDraft.trim() === (username ?? '')}
                style={{ padding: '8px 14px', fontSize: 12.5 }}
                onClick={() => void onUpdateUsername(usernameDraft.trim())}
              >
                Save Handle
              </button>
            </div>
          </div>
        )}

        {/* Companion Naming Convention & Rename */}
        {onRenameCompanion && (
          <div className="settings-block" style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 4 }}>🐾 Companion Name</div>
            <div style={{ fontSize: 11.5, color: 'var(--muted)', marginBottom: 8 }}>
              2 to 18 characters (letters, spaces, hyphens, apostrophes).
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="text"
                className="piku-input"
                maxLength={18}
                value={renameDraft}
                onChange={(e) => setRenameDraft(e.target.value)}
                placeholder="Companion name..."
                style={{ flex: 1, padding: '8px 12px', fontSize: 13 }}
              />
              <button
                type="button"
                className="btn-black"
                disabled={busy || renameDraft.trim().length < 2 || renameDraft.trim() === companionName}
                style={{ padding: '8px 14px', fontSize: 12.5 }}
                onClick={() => void onRenameCompanion(renameDraft.trim())}
              >
                Rename
              </button>
            </div>
          </div>
        )}

        {/* Real-World Foley & Biome Ambience Controls */}
        <div className="settings-block" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <div className="settings-row">
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 800 }}>🔊 Real-World Foley SFX</div>
                <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>Footsteps, diary page flips, camera shutter, splashes & coins</div>
              </div>
              <button
                type="button"
                className={sfxEnabled ? 'btn-black' : 'btn-mist'}
                style={{ padding: '7px 14px', fontSize: 12 }}
                onClick={() => onToggleSfx(!sfxEnabled)}
              >
                {sfxEnabled ? 'On' : 'Muted'}
              </button>
            </div>
            {sfxEnabled && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8 }}>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(sfxVolume * 100)}
                  onChange={(e) => onChangeSfxVolume(Number(e.target.value) / 100)}
                  style={{ flex: 1, accentColor: '#111114' }}
                  aria-label="Foley SFX volume"
                />
                <span style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--muted)', minWidth: 34, textAlign: 'right' }}>
                  {Math.round(sfxVolume * 100)}%
                </span>
              </div>
            )}
          </div>

          <div style={{ borderTop: '1px solid var(--line)', paddingTop: 10 }}>
            <div className="settings-row">
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 800 }}>🌿 Biome & Weather Ambience</div>
                <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>Forest birds, ocean waves, cozy cafe, rain & cottage warmth</div>
              </div>
              <button
                type="button"
                className={ambienceEnabled ? 'btn-black' : 'btn-mist'}
                style={{ padding: '7px 14px', fontSize: 12 }}
                onClick={() => onToggleAmbience(!ambienceEnabled)}
              >
                {ambienceEnabled ? 'On' : 'Muted'}
              </button>
            </div>
            {ambienceEnabled && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8 }}>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(ambienceVolume * 100)}
                  onChange={(e) => onChangeAmbienceVolume(Number(e.target.value) / 100)}
                  style={{ flex: 1, accentColor: '#111114' }}
                  aria-label="Biome ambience volume"
                />
                <span style={{ fontSize: 11.5, fontWeight: 800, color: 'var(--muted)', minWidth: 34, textAlign: 'right' }}>
                  {Math.round(ambienceVolume * 100)}%
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Shared World Visibility */}
        <div className="settings-block">
          <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 6 }}>🌍 Shared World Visibility</div>
          <div style={{ fontSize: 11.5, color: 'var(--muted)', marginBottom: 10 }}>
            Choose who can encounter {companionName} while exploring public worlds.
          </div>
          <div className="seg-pills">
            {(
              [
                ['public', 'Public'],
                ['friends', 'Friends Only'],
                ['private', 'Private'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                className={`seg-pill ${visibility === val ? 'active' : ''}`}
                onClick={() => setVisibility(val)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Notifications */}
        <div className="settings-block">
          <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 8 }}>🔔 Gentle Notifications</div>
          <label className="settings-check">
            <input type="checkbox" checked={notifAll} onChange={(e) => setNotifAll(e.target.checked)} />
            <span>Enable sanctuary updates</span>
          </label>
          <label className="settings-check">
            <input
              type="checkbox"
              checked={notifDiary}
              disabled={!notifAll}
              onChange={(e) => setNotifDiary(e.target.checked)}
            />
            <span>New self-written diary pages</span>
          </label>
          <label className="settings-check">
            <input
              type="checkbox"
              checked={notifSocial}
              disabled={!notifAll}
              onChange={(e) => setNotifSocial(e.target.checked)}
            />
            <span>Friendly open-world encounters</span>
          </label>
        </div>

        <button
          className="btn-black"
          style={{ width: '100%', marginTop: 12 }}
          disabled={busy}
          onClick={() =>
            void onSaveSettings({
              presenceVisibility: visibility,
              notificationsEnabled: notifAll,
              diaryNotifications: notifDiary,
              socialNotifications: notifSocial,
            })
          }
        >
          {busy ? 'Saving...' : 'Save Preferences'}
        </button>

        {/* WorkOS Delegated Identity & Sprite Security */}
        {workosSummary && (
          <div className="settings-block" style={{ marginTop: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <div style={{ fontSize: 13.5, fontWeight: 800 }}>🛡️ WorkOS Identity &amp; Sprite Security</div>
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 800,
                  padding: '2px 8px',
                  borderRadius: 99,
                  background: workosSummary.configured ? '#FFF1E6' : '#F2F4F7',
                  color: workosSummary.configured ? '#B85012' : '#475467',
                }}
              >
                {workosSummary.authProvider === 'workos_authkit'
                  ? 'AuthKit Linked'
                  : workosSummary.configured
                    ? 'WorkOS Ready'
                    : 'Local Audit Mode'}
              </span>
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--muted)', lineHeight: 1.45 }}>
              Agent Blueprint: <code>{workosSummary.blueprintId}</code> · Sprite: <code>{workosSummary.spriteId}</code> · Zero raw partner keys on Sprite · {workosSummary.auditCount} security audit events logged.
            </div>
          </div>
        )}

        {/* Data Export & Account Deletion */}
        <div className="settings-block" style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button type="button" className="btn-mist" style={{ width: '100%' }} onClick={onExportData}>
            📦 Export My Companion Data (JSON)
          </button>

          {!confirmDelete ? (
            <button
              type="button"
              className="btn-mist danger"
              style={{ width: '100%' }}
              onClick={() => setConfirmDelete(true)}
            >
              Delete Account
            </button>
          ) : (
            <div style={{ padding: 12, borderRadius: 14, background: '#FFF1F2', border: '1px solid #FECDD3' }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: '#BE123C', marginBottom: 8 }}>
                Permanently delete your account and sign out?
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn-mist"
                  style={{ flex: 1, padding: '8px 10px', fontSize: 12 }}
                  onClick={() => setConfirmDelete(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-mist danger"
                  style={{ flex: 1, padding: '8px 10px', fontSize: 12, background: '#E11D48', color: '#FFFFFF' }}
                  disabled={busy}
                  onClick={() => void onDeleteAccount()}
                >
                  Confirm Delete
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
};
