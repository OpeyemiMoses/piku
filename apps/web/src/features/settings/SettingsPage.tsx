import React, { useEffect, useState } from 'react';
import { ModalSelect } from '../../components/ModalSelect.tsx';
import type { AccountSettingsState } from '../../components/SettingsModal.tsx';
import {
  ArrowLeftIcon,
  CaptionsIcon,
  ChatBubbleIcon,
  DownloadIcon,
  LockIcon,
  LogOutIcon,
  MicIcon,
  ShieldPrivacyIcon,
  TrashIcon,
  UserProfileIcon,
  VolumeMutedIcon,
  VolumeOnIcon,
} from '../../components/UiIcons.tsx';

export const VOICE_LANGUAGE_OPTIONS = [
  { value: 'multi', label: 'Auto-Detect (Multilingual)', subtitle: 'Speak naturally in English, Spanish, French, German, Portuguese, or Japanese' },
  { value: 'en', label: 'English', subtitle: 'English voice recognition & commands' },
  { value: 'es', label: 'Español (Spanish)', subtitle: 'Reconocimiento de voz en español' },
  { value: 'fr', label: 'Français (French)', subtitle: 'Reconnaissance vocale en français' },
  { value: 'de', label: 'Deutsch (German)', subtitle: 'Spracherkennung auf Deutsch' },
  { value: 'pt', label: 'Português (Portuguese)', subtitle: 'Reconhecimento de voz em português' },
  { value: 'ja', label: '日本語 (Japanese)', subtitle: '日本語の音声認識' },
];

export interface SettingsPageProps {
  userEmail: string;
  displayName: string;
  username: string;
  companionName: string;
  growthStage: 'baby' | 'sprout' | 'grown' | 'radiant';
  settings: AccountSettingsState;
  ownerUnreadCount: number;
  sfxEnabled: boolean;
  sfxVolume: number;
  ambienceEnabled: boolean;
  ambienceVolume: number;
  captionsEnabled: boolean;
  voiceControlEnabled: boolean;
  voiceLanguage: string;
  busy: boolean;
  onBack: () => void;
  onUpdateUsername: (nextUsername: string) => Promise<void>;
  onRenameCompanion: (nextName: string) => Promise<void>;
  onOpenOwnerChat: () => void;
  onToggleSfx: (next: boolean) => void;
  onChangeSfxVolume: (vol: number) => void;
  onToggleAmbience: (next: boolean) => void;
  onChangeAmbienceVolume: (vol: number) => void;
  onToggleCaptions: (next: boolean) => void;
  onToggleVoiceControl: (next: boolean) => void;
  onChangeVoiceLanguage: (lang: string) => void;
  onPreviewPetVoice?: () => void;
  onSaveSettings: (next: AccountSettingsState) => Promise<void>;
  onExportData: () => void;
  onSignOut: () => void;
  onDeleteAccount: () => Promise<void>;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  userEmail,
  displayName,
  username,
  companionName,
  growthStage,
  settings,
  ownerUnreadCount,
  sfxEnabled,
  sfxVolume,
  ambienceEnabled,
  ambienceVolume,
  captionsEnabled,
  voiceControlEnabled,
  voiceLanguage,
  busy,
  onBack,
  onUpdateUsername,
  onRenameCompanion,
  onOpenOwnerChat,
  onToggleSfx,
  onChangeSfxVolume,
  onToggleAmbience,
  onChangeAmbienceVolume,
  onToggleCaptions,
  onToggleVoiceControl,
  onChangeVoiceLanguage,
  onPreviewPetVoice,
  onSaveSettings,
  onExportData,
  onSignOut,
  onDeleteAccount,
}) => {
  const [usernameDraft, setUsernameDraft] = useState(username);
  const [renameDraft, setRenameDraft] = useState(companionName);
  const [visibility, setVisibility] = useState<AccountSettingsState['presenceVisibility']>(settings.presenceVisibility);
  const [notifAll, setNotifAll] = useState(settings.notificationsEnabled);
  const [notifDiary, setNotifDiary] = useState(settings.diaryNotifications);
  const [notifSocial, setNotifSocial] = useState(settings.socialNotifications);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setUsernameDraft(username);
  }, [username]);

  useEffect(() => {
    setRenameDraft(companionName);
  }, [companionName]);

  useEffect(() => {
    setVisibility(settings.presenceVisibility);
    setNotifAll(settings.notificationsEnabled);
    setNotifDiary(settings.diaryNotifications);
    setNotifSocial(settings.socialNotifications);
  }, [settings]);

  const canRenamePet = growthStage === 'baby';

  return (
    <div
      style={{
        width: '100%',
        maxWidth: 720,
        margin: '0 auto',
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
        paddingBottom: 28,
      }}
    >
      {/* Page Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            type="button"
            className="icon-circle"
            onClick={onBack}
            aria-label="Back to Sanctuary"
            title="Back"
          >
            <ArrowLeftIcon size={18} />
          </button>
          <div>
            <div className="section-kicker">Preferences &amp; Account</div>
            <h2 className="section-heading" style={{ fontSize: 24, margin: 0 }}>
              Settings
            </h2>
          </div>
        </div>
        <div style={{ fontSize: 12.5, color: 'var(--muted)', fontWeight: 700 }}>
          {username ? `@${username}` : displayName}
        </div>
      </div>

      {/* 1. PROFILE & COMPANION IDENTITY */}
      <div className="clean-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            style={{
              width: 36,
              height: 36,
              borderRadius: 12,
              background: '#f3f4f6',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#111114',
            }}
          >
            <UserProfileIcon size={18} />
          </span>
          <div>
            <div style={{ fontSize: 15, fontWeight: 800 }}>Profile &amp; Companion</div>
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>
              {displayName} · {userEmail}
            </div>
          </div>
        </div>

        {/* Owner @username */}
        <div className="settings-block">
          <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 4 }}>Owner Username</div>
          <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 8 }}>
            Friends can search and add you with <b>@{username || 'yourhandle'}</b> (3 to 20 lowercase letters, numbers, or underscores).
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="text"
              className="piku-input"
              maxLength={20}
              value={usernameDraft}
              onChange={(e) =>
                setUsernameDraft(
                  e.target.value.replace(/[^a-zA-Z0-9_@]/g, '').replace(/^@+/, '').toLowerCase(),
                )
              }
              placeholder="your_username"
              style={{ flex: 1, padding: '9px 12px', fontSize: 13 }}
            />
            <button
              type="button"
              className="btn-black"
              disabled={busy || usernameDraft.trim().length < 3 || usernameDraft.trim() === username}
              style={{ padding: '9px 16px', fontSize: 12.5 }}
              onClick={() => void onUpdateUsername(usernameDraft.trim())}
            >
              Save
            </button>
          </div>
        </div>

        {/* Companion Name (Baby stage only!) */}
        <div className="settings-block">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
            <div style={{ fontSize: 13.5, fontWeight: 800 }}>Companion Name</div>
            {!canRenamePet && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  fontSize: 11,
                  fontWeight: 800,
                  padding: '3px 9px',
                  borderRadius: 999,
                  background: '#f3f4f6',
                  color: '#4b5563',
                }}
              >
                <LockIcon size={12} />
                Locked after Baby stage
              </span>
            )}
          </div>
          <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 8 }}>
            {canRenamePet
              ? 'You can only change your companion name at birth or while they are still a Baby. Once they grow into a Sprout, their name becomes permanent.'
              : `${companionName} has grown past the Baby stage, so their name is now permanent.`}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="text"
              className="piku-input"
              maxLength={18}
              disabled={!canRenamePet || busy}
              value={renameDraft}
              onChange={(e) => setRenameDraft(e.target.value)}
              placeholder="Companion name..."
              style={{
                flex: 1,
                padding: '9px 12px',
                fontSize: 13,
                opacity: canRenamePet ? 1 : 0.65,
              }}
            />
            <button
              type="button"
              className="btn-black"
              disabled={!canRenamePet || busy || renameDraft.trim().length < 2 || renameDraft.trim() === companionName}
              style={{ padding: '9px 16px', fontSize: 12.5 }}
              onClick={() => void onRenameCompanion(renameDraft.trim())}
            >
              Rename
            </button>
          </div>
        </div>
      </div>

      {/* 2. OWNER CHAT & MESSAGES */}
      <div className="clean-card">
        <div className="settings-row" style={{ gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span
              style={{
                width: 36,
                height: 36,
                borderRadius: 12,
                background: '#f3f4f6',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#111114',
              }}
            >
              <ChatBubbleIcon size={18} />
            </span>
            <div>
              <div style={{ fontSize: 15, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
                <span>Owner Chat &amp; World Chat</span>
                {ownerUnreadCount > 0 && (
                  <span
                    style={{
                      padding: '2px 8px',
                      borderRadius: 999,
                      background: '#16a34a',
                      color: '#ffffff',
                      fontSize: 11,
                      fontWeight: 800,
                    }}
                  >
                    {ownerUnreadCount} unread
                  </span>
                )}
              </div>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                Message friends directly or chat with owners exploring nearby
              </div>
            </div>
          </div>
          <button
            type="button"
            className="btn-black"
            style={{ padding: '9px 16px', fontSize: 12.5 }}
            onClick={onOpenOwnerChat}
          >
            Open Chat
          </button>
        </div>
      </div>

      {/* 3. SOUND & AMBIENCE */}
      <div className="clean-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            style={{
              width: 36,
              height: 36,
              borderRadius: 12,
              background: '#f3f4f6',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#111114',
            }}
          >
            {sfxEnabled || ambienceEnabled ? <VolumeOnIcon size={18} /> : <VolumeMutedIcon size={18} />}
          </span>
          <div>
            <div style={{ fontSize: 15, fontWeight: 800 }}>Sound &amp; Ambience</div>
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>
              Control footsteps, interactions, weather audio, and companion voice
            </div>
          </div>
        </div>

        <div className="settings-block" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <div className="settings-row">
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 800 }}>Sound Effects</div>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                  Footsteps, diary pages, camera shutter, snacks, and coins
                </div>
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
                  aria-label="Sound effects volume"
                />
                <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--muted)', minWidth: 36, textAlign: 'right' }}>
                  {Math.round(sfxVolume * 100)}%
                </span>
              </div>
            )}
          </div>

          <div style={{ borderTop: '1px solid var(--line)', paddingTop: 12 }}>
            <div className="settings-row">
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 800 }}>World &amp; Weather Ambience</div>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                  Forest breeze, ocean waves, cozy cafe, rain, and cottage warmth
                </div>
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
                  aria-label="Ambience volume"
                />
                <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--muted)', minWidth: 36, textAlign: 'right' }}>
                  {Math.round(ambienceVolume * 100)}%
                </span>
              </div>
            )}
          </div>

          {onPreviewPetVoice && (
            <div style={{ borderTop: '1px solid var(--line)', paddingTop: 12 }} className="settings-row">
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 800 }}>{companionName}&apos;s Voice</div>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                  Hear a quick greeting from {companionName}
                </div>
              </div>
              <button
                type="button"
                className="btn-mist"
                style={{ padding: '7px 14px', fontSize: 12 }}
                disabled={busy}
                onClick={onPreviewPetVoice}
              >
                Play Greeting
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 3B. VOICE CONTROL & ACCESSIBILITY */}
      <div className="clean-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            style={{
              width: 36,
              height: 36,
              borderRadius: 12,
              background: '#f3f4f6',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#111114',
            }}
          >
            <CaptionsIcon size={18} />
          </span>
          <div>
            <div style={{ fontSize: 15, fontWeight: 800 }}>Voice Control &amp; Accessibility</div>
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>
              Hands-free voice commands for your pet, live closed captions, and multilingual speech
            </div>
          </div>
        </div>

        <div className="settings-block" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="settings-row">
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 800 }}>Live Subtitles &amp; Captions</div>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                Display real-time readable captions whenever {companionName} speaks or narrates
              </div>
            </div>
            <button
              type="button"
              className={captionsEnabled ? 'btn-black' : 'btn-mist'}
              style={{ padding: '7px 14px', fontSize: 12 }}
              onClick={() => onToggleCaptions(!captionsEnabled)}
            >
              {captionsEnabled ? 'On' : 'Off'}
            </button>
          </div>

          <div style={{ borderTop: '1px solid var(--line)', paddingTop: 12 }} className="settings-row">
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <MicIcon size={14} />
                <span>Hands-Free Voice Button</span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                Show the mic button on screen to say &quot;Feed&quot;, &quot;Take a nap&quot;, &quot;Explore Forest&quot;, or &quot;Read diary&quot;
              </div>
            </div>
            <button
              type="button"
              className={voiceControlEnabled ? 'btn-black' : 'btn-mist'}
              style={{ padding: '7px 14px', fontSize: 12 }}
              onClick={() => onToggleVoiceControl(!voiceControlEnabled)}
            >
              {voiceControlEnabled ? 'Shown' : 'Hidden'}
            </button>
          </div>

          <div style={{ borderTop: '1px solid var(--line)', paddingTop: 12 }}>
            <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 4 }}>Spoken Language</div>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 8 }}>
              Speak to {companionName} hands-free or in chat in your preferred language.
            </div>
            <ModalSelect
              title="Choose Spoken Language"
              value={voiceLanguage}
              options={VOICE_LANGUAGE_OPTIONS}
              onChange={onChangeVoiceLanguage}
            />
          </div>
        </div>
      </div>

      {/* 4. PRIVACY & NOTIFICATIONS */}
      <div className="clean-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            style={{
              width: 36,
              height: 36,
              borderRadius: 12,
              background: '#f3f4f6',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#111114',
            }}
          >
            <ShieldPrivacyIcon size={18} />
          </span>
          <div>
            <div style={{ fontSize: 15, fontWeight: 800 }}>Privacy &amp; Notifications</div>
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>
              Choose who can see {companionName} out in the world and what alerts you receive
            </div>
          </div>
        </div>

        <div className="settings-block">
          <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 4 }}>Shared World Visibility</div>
          <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 10 }}>
            Controls who can see {companionName} exploring or visit your sanctuary when you are online.
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {(
              [
                ['public', 'Everyone'],
                ['friends', 'Friends Only'],
                ['private', 'Private'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                className={visibility === val ? 'btn-black' : 'btn-mist'}
                style={{ padding: '10px 8px', fontSize: 12.5 }}
                onClick={() => setVisibility(val)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="settings-block" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <label className="settings-row" style={{ cursor: 'pointer' }}>
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 800 }}>All Notifications</div>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>Master switch for in-app alerts</div>
            </div>
            <input
              type="checkbox"
              checked={notifAll}
              onChange={(e) => setNotifAll(e.target.checked)}
              style={{ width: 18, height: 18, accentColor: '#111114' }}
            />
          </label>
          <label className="settings-row" style={{ cursor: 'pointer' }}>
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 800 }}>Diary Updates</div>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>Know when {companionName} writes a new page</div>
            </div>
            <input
              type="checkbox"
              checked={notifDiary}
              disabled={!notifAll}
              onChange={(e) => setNotifDiary(e.target.checked)}
              style={{ width: 18, height: 18, accentColor: '#111114' }}
            />
          </label>
          <label className="settings-row" style={{ cursor: 'pointer' }}>
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 800 }}>Friends, Visits &amp; Gifts</div>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>Friend requests, home visits, gifts, and meetups</div>
            </div>
            <input
              type="checkbox"
              checked={notifSocial}
              disabled={!notifAll}
              onChange={(e) => setNotifSocial(e.target.checked)}
              style={{ width: 18, height: 18, accentColor: '#111114' }}
            />
          </label>
        </div>

        <button
          type="button"
          className="btn-black"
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
          Save Privacy &amp; Notification Preferences
        </button>
      </div>

      {/* 5. ACCOUNT, DATA, SIGN OUT & DELETE ACCOUNT (AT VERY BOTTOM) */}
      <div className="clean-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ fontSize: 15, fontWeight: 800 }}>Account &amp; Data</div>

        <button
          type="button"
          className="btn-mist"
          style={{ width: '100%', justifyContent: 'flex-start', padding: '12px 16px' }}
          disabled={busy}
          onClick={onExportData}
        >
          <DownloadIcon size={16} />
          <span>Export My Sanctuary Data (JSON)</span>
        </button>

        <button
          type="button"
          className="btn-mist"
          style={{ width: '100%', justifyContent: 'flex-start', padding: '12px 16px' }}
          disabled={busy}
          onClick={onSignOut}
        >
          <LogOutIcon size={16} />
          <span>Sign Out</span>
        </button>

        <div style={{ borderTop: '1px solid var(--line)', paddingTop: 12, marginTop: 4 }}>
          {!confirmDelete ? (
            <button
              type="button"
              className="btn-mist danger"
              style={{ width: '100%', justifyContent: 'flex-start', padding: '12px 16px' }}
              disabled={busy}
              onClick={() => setConfirmDelete(true)}
            >
              <TrashIcon size={16} />
              <span>Delete Account</span>
            </button>
          ) : (
            <div
              style={{
                padding: 14,
                borderRadius: 16,
                background: '#fff5f5',
                border: '1px solid #fecaca',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 800, color: '#991b1b' }}>
                Permanently delete your account and {companionName}&apos;s sanctuary?
              </div>
              <div style={{ fontSize: 12, color: '#7f1d1d' }}>
                This removes your companion, diary pages, inventory, messages, and profile permanently.
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn-mist"
                  style={{ flex: 1 }}
                  disabled={busy}
                  onClick={() => setConfirmDelete(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-black"
                  style={{ flex: 1, background: '#dc2626', color: '#ffffff' }}
                  disabled={busy}
                  onClick={() => void onDeleteAccount()}
                >
                  Yes, Delete Permanently
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
