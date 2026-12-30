import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ModalSelect } from '../../shared/components/ModalSelect.tsx';
import type { AccountSettingsState } from './settings.types.ts';
import {
  ArrowLeftIcon,
  CaptionsIcon,
  ChatBubbleIcon,
  LockIcon,
  LogOutIcon,
  MicIcon,
  ShieldPrivacyIcon,
  TrashIcon,
  UserProfileIcon,
  VolumeMutedIcon,
  VolumeOnIcon,
} from '../../shared/components/UiIcons.tsx';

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
  isAdmin?: boolean;
  busy: boolean;
  onBack: () => void;
  onOpenAdminOps?: () => void;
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
  isAdmin = false,
  busy,
  onBack,
  onOpenAdminOps,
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
  onSignOut,
  onDeleteAccount,
}) => {
  const [usernameDraft, setUsernameDraft] = useState(username);
  const [renameDraft, setRenameDraft] = useState(companionName);
  const [visibility, setVisibility] = useState<AccountSettingsState['presenceVisibility']>(settings.presenceVisibility);
  const [notifAll, setNotifAll] = useState(settings.notificationsEnabled);
  const [notifDiary, setNotifDiary] = useState(settings.diaryNotifications);
  const [notifSocial, setNotifSocial] = useState(settings.socialNotifications);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const isFounderAdmin = isAdmin && userEmail.trim().toLowerCase() === 'opeyemimosesawt@gmail.com';
  const canConfirmDelete = deleteConfirmText.trim().toLowerCase() === 'delete' && !busy && !deleting;

  useEffect(() => {
    if (!deleteModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleting) {
        setDeleteModalOpen(false);
        setDeleteConfirmText('');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [deleteModalOpen, deleting]);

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

      {/* 4B. FOUNDER-ONLY ADMIN & OPS CONSOLE (STRICTLY FOR opeyemimosesawt@gmail.com) */}
      {isFounderAdmin && onOpenAdminOps && (
        <div
          className="clean-card"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            border: '1.5px solid #cbd5e1',
            background: '#f8fafc',
          }}
        >
          <div>
            <div style={{ fontSize: 15, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 7 }}>
              <ShieldPrivacyIcon size={17} />
              <span>Admin &amp; Ops Panel</span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
              Track users, Sprites, partner connectors, moderation reports, feature flags, and audit logs.
            </div>
          </div>
          <button
            type="button"
            className="btn-black"
            style={{ padding: '9px 16px', fontSize: 12.5, whiteSpace: 'nowrap' }}
            onClick={onOpenAdminOps}
          >
            Open Console
          </button>
        </div>
      )}

      {/* 5. ACCOUNT, SIGN OUT & DELETE ACCOUNT (AT VERY BOTTOM) */}
      <div className="clean-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ fontSize: 15, fontWeight: 800 }}>Account</div>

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
          <button
            type="button"
            className="btn-mist danger"
            style={{ width: '100%', justifyContent: 'flex-start', padding: '12px 16px' }}
            disabled={busy}
            onClick={() => {
              setDeleteConfirmText('');
              setDeleteModalOpen(true);
            }}
          >
            <TrashIcon size={16} />
            <span>Delete Account</span>
          </button>
        </div>
      </div>

      {/* PERMANENT DELETE ACCOUNT CONFIRMATION MODAL */}
      {deleteModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="modal-backdrop"
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 10060,
              background: 'rgba(15, 23, 42, 0.58)',
              backdropFilter: 'blur(10px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 16,
            }}
            onClick={() => {
              if (!deleting) {
                setDeleteModalOpen(false);
                setDeleteConfirmText('');
              }
            }}
          >
            <div
              className="modal-card"
              role="dialog"
              aria-modal="true"
              aria-labelledby="piku-delete-account-title"
              onClick={(e) => e.stopPropagation()}
              style={{
                width: '100%',
                maxWidth: 440,
                padding: 22,
                borderRadius: 24,
                background: '#ffffff',
                boxShadow: '0 26px 70px rgba(0, 0, 0, 0.34)',
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                <div>
                  <div className="section-kicker" style={{ color: '#dc2626' }}>
                    Permanent Action
                  </div>
                  <h2 id="piku-delete-account-title" className="section-heading" style={{ margin: 0, fontSize: 20, color: '#991b1b' }}>
                    Delete Account Permanently?
                  </h2>
                </div>
                <button
                  type="button"
                  className="icon-circle"
                  disabled={deleting}
                  onClick={() => {
                    setDeleteModalOpen(false);
                    setDeleteConfirmText('');
                  }}
                  aria-label="Close delete confirmation"
                >
                  ✕
                </button>
              </div>

              <div
                style={{
                  padding: 13,
                  borderRadius: 14,
                  background: '#fff1f2',
                  border: '1px solid #fecdd3',
                  fontSize: 13,
                  lineHeight: 1.5,
                  color: '#881337',
                  fontWeight: 600,
                }}
              >
                Deleting your account removes your profile, <strong>{companionName}</strong>, all diary pages, photos,
                inventory items, Star Coins, friends, and messages permanently from the database.{' '}
                <strong>You will not be able to recover this account once deleted.</strong>
              </div>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span style={{ fontSize: 12.5, fontWeight: 700, color: '#334155' }}>
                  Type <strong>delete</strong> below to confirm:
                </span>
                <input
                  className="piku-input"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="delete"
                  autoComplete="off"
                  autoFocus
                  disabled={deleting}
                />
              </label>

              <div style={{ display: 'flex', gap: 8, marginTop: 2 }}>
                <button
                  type="button"
                  className="btn-mist"
                  style={{ flex: 1 }}
                  disabled={deleting}
                  onClick={() => {
                    setDeleteModalOpen(false);
                    setDeleteConfirmText('');
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-black"
                  style={{
                    flex: 1,
                    background: canConfirmDelete ? '#dc2626' : '#fca5a5',
                    color: '#ffffff',
                    cursor: canConfirmDelete ? 'pointer' : 'not-allowed',
                  }}
                  disabled={!canConfirmDelete}
                  onClick={async () => {
                    if (!canConfirmDelete) return;
                    setDeleting(true);
                    try {
                      await onDeleteAccount();
                    } finally {
                      setDeleting(false);
                    }
                  }}
                >
                  {deleting ? 'Deleting...' : 'Delete Permanently'}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};
