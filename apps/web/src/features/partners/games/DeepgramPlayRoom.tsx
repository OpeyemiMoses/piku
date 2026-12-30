import React, { useEffect, useRef, useState } from 'react';
import type { PartnerPlaceSpec } from '../partner-worlds.constants.ts';
import type { ApiFetchFn } from '../partners.types.ts';
import {
  playModeledCompanionSpeech,
  startMicRecorder,
  stopCompanionSpeech,
  type ActiveVoiceRecorder,
  type SpeakResponsePayload,
} from '../../../shared/lib/pet-voice.ts';
import { CoinValue, MicIcon, SparkleIcon, VolumeOnIcon } from '../../../shared/components/UiIcons.tsx';

// ============================================================================
// 3. DEEPGRAM STARLIGHT RADIO PLAY ROOM: Pet Mad-Libs DJ + Live Voice Shoutout
// ============================================================================
const RADIO_PROMPTS = [
  'Hello Starlight Village, keep it cozy!',
  'Good vibes from Starlight Arcade!',
  'Time for snacks and sunny adventures!',
];

export const DeepgramPlayRoom: React.FC<{
  place: PartnerPlaceSpec;
  companionName: string;
  speciesSlug: string;
  apiFetch: ApiFetchFn;
  onStatus: (msg: string) => void;
  onInventoryUpdated: () => Promise<void> | void;
}> = ({ place, companionName, speciesSlug, apiFetch, onStatus, onInventoryUpdated }) => {
  const [snackWord, setSnackWord] = useState('Honey Pancakes');
  const [placeWord, setPlaceWord] = useState('Mosslight Forest');
  const [vibeWord, setVibeWord] = useState('extra sparkly');
  const [onAir, setOnAir] = useState(false);
  const [promptIdx, setPromptIdx] = useState(0);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [heardLine, setHeardLine] = useState<string | null>(null);
  const recRef = useRef<ActiveVoiceRecorder | null>(null);

  useEffect(() => () => recRef.current?.cancel(), []);

  const madLibsScript = `Welcome back to Starlight Radio! This is DJ ${companionName} reminding everyone to grab some ${snackWord} before heading out to ${placeWord}. Today's village forecast is looking ${vibeWord}!`;

  const handleBroadcastAd = async () => {
    setBusy(true);
    setOnAir(true);
    try {
      const res = await apiFetch<SpeakResponsePayload>('/api/voice/speak', {
        method: 'POST',
        body: { text: madLibsScript, speciesSlug, emotion: 'excited' },
      });
      onStatus(`ON AIR: DJ ${companionName} is broadcasting live!`);
      await playModeledCompanionSpeech(res, madLibsScript, () => setOnAir(false), `DJ ${companionName}`);
    } catch (err: any) {
      setOnAir(false);
      onStatus(err?.message ?? 'Studio broadcast paused right now.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleShoutout = async () => {
    if (recording && recRef.current) {
      setRecording(false);
      setBusy(true);
      try {
        const audio = await recRef.current.stop();
        recRef.current = null;
        if (!audio) {
          onStatus('No audio caught. Tap Speak, say the line clearly, then tap Send.');
          return;
        }
        const stt = await apiFetch<any>('/api/voice/transcribe', {
          method: 'POST',
          body: { audioBase64: audio.audioBase64, mimeType: audio.mimeType, language: 'multi' },
        });
        const spoken = String(stt?.transcript ?? '').trim();
        setHeardLine(spoken || '(no speech detected)');
        if (spoken.length >= 4) {
          const rew = await apiFetch<any>('/api/world/activity', {
            method: 'POST',
            body: {
              destinationId: place.destinationId,
              activityTitle: 'Deepgram On-Air Shoutout',
              summary: `Broadcasted live on Starlight Radio: "${spoken.slice(0, 80)}"`,
              coins: 15,
            },
          }).catch(() => null);
          onStatus(
            rew?.cooldownActive
              ? `Live shoutout heard: "${spoken}"!`
              : `Live shoutout aired! Earned +${rew?.earnedCoins ?? 15} Star Coins at Starlight Radio!`,
          );
          setPromptIdx((i) => (i + 1) % RADIO_PROMPTS.length);
          await onInventoryUpdated();
        }
      } finally {
        setBusy(false);
      }
      return;
    }

    try {
      stopCompanionSpeech();
      recRef.current = await startMicRecorder();
      setRecording(true);
    } catch {
      onStatus('Allow microphone access to record a live Starlight Radio shoutout.');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Mad-Libs Live DJ Ad */}
      <div style={{ padding: 16, borderRadius: 18, background: '#FFFFFF', border: `1.5px solid ${place.accentBorder}`, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: 15, fontWeight: 800, color: '#171A26' }}>DJ {companionName}&apos;s Mad-Libs Broadcast</div>
          <span style={{ fontSize: 11, fontWeight: 800, padding: '3px 9px', borderRadius: 999, background: onAir ? '#EF4444' : '#E6FBF7', color: onAir ? '#FFFFFF' : place.accentColor }}>
            {onAir ? 'ON AIR' : 'STUDIO READY'}
          </span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
          <div>
            <label style={{ fontSize: 11, fontWeight: 800, color: '#64748B' }}>Favorite Snack</label>
            <input type="text" value={snackWord} onChange={(e) => setSnackWord(e.target.value)} maxLength={28} style={{ width: '100%', boxSizing: 'border-box', padding: '7px 10px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 12.5, marginTop: 3 }} />
          </div>
          <div>
            <label style={{ fontSize: 11, fontWeight: 800, color: '#64748B' }}>Hangout Spot</label>
            <input type="text" value={placeWord} onChange={(e) => setPlaceWord(e.target.value)} maxLength={28} style={{ width: '100%', boxSizing: 'border-box', padding: '7px 10px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 12.5, marginTop: 3 }} />
          </div>
          <div>
            <label style={{ fontSize: 11, fontWeight: 800, color: '#64748B' }}>Today&apos;s Vibe</label>
            <input type="text" value={vibeWord} onChange={(e) => setVibeWord(e.target.value)} maxLength={28} style={{ width: '100%', boxSizing: 'border-box', padding: '7px 10px', borderRadius: 10, border: '1px solid #CBD5E1', fontSize: 12.5, marginTop: 3 }} />
          </div>
        </div>
        <div style={{ fontSize: 12.5, color: '#334155', background: '#F8FAFC', padding: '10px 12px', borderRadius: 12, fontStyle: 'italic' }}>
          &quot;{madLibsScript}&quot;
        </div>
        <div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleBroadcastAd()}
            style={{
              padding: '9px 16px',
              borderRadius: 12,
              border: 'none',
              background: place.accentColor,
              color: '#FFFFFF',
              fontSize: 13,
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              cursor: 'pointer',
            }}
          >
            <VolumeOnIcon size={15} />
            <span>{onAir ? 'Broadcasting...' : `Hear DJ ${companionName} On Air`}</span>
          </button>
        </div>
      </div>

      {/* Live Mic Voice Shoutout */}
      <div style={{ padding: 15, borderRadius: 18, background: '#F8FAFC', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontSize: 14, fontWeight: 800, color: '#171A26' }}>
          On-Air Mic Challenge (Earn <CoinValue amount={15} size={12} />)
        </div>
        <div style={{ fontSize: 12.5, color: '#475569' }}>
          Speak this radio cue live (any language works with Deepgram Nova-3): <strong>&quot;{RADIO_PROMPTS[promptIdx]}&quot;</strong>
        </div>
        <div>
          <button
            type="button"
            disabled={busy && !recording}
            onClick={() => void handleToggleShoutout()}
            style={{
              padding: '9px 15px',
              borderRadius: 12,
              border: 'none',
              background: recording ? '#DC2626' : '#111114',
              color: '#FFFFFF',
              fontSize: 12.5,
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              cursor: 'pointer',
            }}
          >
            <MicIcon size={15} />
            <span>{recording ? 'Stop & Air Shoutout' : 'Record Live Shoutout'}</span>
          </button>
        </div>
        {heardLine && (
          <div style={{ fontSize: 12, color: '#0F5146', background: '#E6FBF7', padding: '8px 10px', borderRadius: 10 }}>
            <strong>Deepgram heard:</strong> &quot;{heardLine}&quot;
          </div>
        )}
      </div>
    </div>
  );
};

