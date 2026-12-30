import React, { useEffect, useRef, useState } from 'react';
import {
  playModeledCompanionSpeech,
  runBrowserSpeechRecognitionOnce,
  startMicRecorder,
  stopCompanionSpeech,
  subscribeVoiceCaptions,
  type ActiveVoiceRecorder,
  type SpeakResponsePayload,
  type VoiceCaptionState,
} from '../lib/petVoice.ts';
import { CaptionsIcon, MicIcon, StopCircleIcon } from './UiIcons.tsx';

export interface VoiceCommandAction {
  type:
    | 'care_feed'
    | 'care_sleep'
    | 'care_play'
    | 'care_clean'
    | 'travel'
    | 'open_tab'
    | 'read_diary'
    | 'take_photo'
    | 'check_friends'
    | 'chat';
  target?: string;
  label: string;
  spokenAck: string;
}

interface VoiceCommandOverlayProps {
  companionName: string;
  captionsEnabled: boolean;
  voiceControlEnabled: boolean;
  voiceLanguage: string;
  apiFetch: <T = any>(path: string, options?: { method?: string; body?: unknown }) => Promise<T>;
  onExecuteAction: (action: VoiceCommandAction, transcript: string) => Promise<void> | void;
  onStatusToast?: (msg: string) => void;
}

export const VoiceCommandOverlay: React.FC<VoiceCommandOverlayProps> = ({
  companionName,
  captionsEnabled,
  voiceControlEnabled,
  voiceLanguage,
  apiFetch,
  onExecuteAction,
  onStatusToast,
}) => {
  const [caption, setCaption] = useState<VoiceCaptionState | null>(null);
  const [listening, setListening] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [lastHeard, setLastHeard] = useState<string | null>(null);
  const recorderRef = useRef<ActiveVoiceRecorder | null>(null);
  const autoStopTimerRef = useRef<number | null>(null);
  const heardClearRef = useRef<number | null>(null);

  useEffect(() => {
    return subscribeVoiceCaptions(setCaption);
  }, []);

  useEffect(() => {
    return () => {
      if (autoStopTimerRef.current) window.clearTimeout(autoStopTimerRef.current);
      if (heardClearRef.current) window.clearTimeout(heardClearRef.current);
      recorderRef.current?.cancel();
    };
  }, []);

  const showHeardBriefly = (text: string) => {
    setLastHeard(text);
    if (heardClearRef.current) window.clearTimeout(heardClearRef.current);
    heardClearRef.current = window.setTimeout(() => setLastHeard(null), 4800);
  };

  const dispatchCommandResponse = async (res: {
    ok?: boolean;
    transcript?: string;
    action?: VoiceCommandAction | null;
    spokenReply?: string;
    speechPayload?: SpeakResponsePayload | null;
  }) => {
    const transcript = String(res?.transcript ?? '').trim();
    if (!transcript || !res?.action) {
      onStatusToast?.('Did not catch a command. Try saying "Feed", "Nap", "Explore Forest", or "Read diary".');
      return;
    }

    showHeardBriefly(`"${transcript}" -> ${res.action.label}`);

    if (res.speechPayload && res.spokenReply) {
      void playModeledCompanionSpeech(res.speechPayload, res.spokenReply, undefined, companionName);
    }

    await onExecuteAction(res.action, transcript);
  };

  const finishRecordingAndExecute = async () => {
    if (autoStopTimerRef.current) {
      window.clearTimeout(autoStopTimerRef.current);
      autoStopTimerRef.current = null;
    }
    const rec = recorderRef.current;
    recorderRef.current = null;
    setListening(false);
    if (!rec) return;

    setProcessing(true);
    try {
      const audio = await rec.stop();
      if (!audio) {
        onStatusToast?.('Hold on for a second while speaking your command.');
        return;
      }
      const res = await apiFetch<any>('/api/voice/command', {
        method: 'POST',
        body: {
          audioBase64: audio.audioBase64,
          mimeType: audio.mimeType,
          language: voiceLanguage,
        },
      });
      if (res?.ok && res?.transcript) {
        await dispatchCommandResponse(res);
      } else {
        // Fallback to browser SpeechRecognition if Deepgram connector returned empty/unconfigured
        try {
          const browserText = await runBrowserSpeechRecognitionOnce(voiceLanguage);
          if (browserText) {
            const parsedRes = await apiFetch<any>('/api/voice/command', {
              method: 'POST',
              body: { transcript: browserText, language: voiceLanguage },
            });
            await dispatchCommandResponse(parsedRes);
          } else {
            onStatusToast?.('Could not hear speech clearly. Tap the mic and try again.');
          }
        } catch {
          onStatusToast?.('Could not hear a command. Try speaking a bit closer to the mic.');
        }
      }
    } catch (err: any) {
      onStatusToast?.(err?.message ?? 'Voice command could not be processed right now.');
    } finally {
      setProcessing(false);
    }
  };

  const handleToggleVoiceCommand = async () => {
    if (processing) return;

    if (listening) {
      await finishRecordingAndExecute();
      return;
    }

    stopCompanionSpeech();
    try {
      const rec = await startMicRecorder();
      recorderRef.current = rec;
      setListening(true);
      // Auto-stop after 6.5 seconds so hands-free users do not even have to tap a second time!
      autoStopTimerRef.current = window.setTimeout(() => {
        void finishRecordingAndExecute();
      }, 6500);
    } catch {
      // Fallback directly to browser Web Speech Recognition when MediaRecorder is unavailable
      setListening(true);
      try {
        const spoken = await runBrowserSpeechRecognitionOnce(voiceLanguage);
        setListening(false);
        if (!spoken) {
          onStatusToast?.('No speech detected. Try again!');
          return;
        }
        setProcessing(true);
        const parsedRes = await apiFetch<any>('/api/voice/command', {
          method: 'POST',
          body: { transcript: spoken, language: voiceLanguage },
        });
        await dispatchCommandResponse(parsedRes);
      } catch (err: any) {
        setListening(false);
        onStatusToast?.(err?.message ?? 'Microphone permission is needed for hands-free voice control.');
      } finally {
        setProcessing(false);
      }
    }
  };

  return (
    <>
      {/* Accessible Live Closed Captions Bar */}
      {captionsEnabled && caption && caption.active && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed',
            left: '50%',
            bottom: 'calc(var(--dock-height, 84px) + 18px)',
            transform: 'translateX(-50%)',
            zIndex: 8200,
            maxWidth: 'min(560px, calc(100vw - 28px))',
            background: 'rgba(17, 17, 20, 0.92)',
            color: '#FFFFFF',
            borderRadius: 18,
            padding: '10px 14px',
            boxShadow: '0 14px 36px rgba(15, 23, 42, 0.34)',
            border: '1px solid rgba(255, 255, 255, 0.16)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 28,
              height: 28,
              borderRadius: 10,
              background: 'rgba(255, 255, 255, 0.14)',
              flexShrink: 0,
            }}
            aria-hidden="true"
          >
            <CaptionsIcon size={15} />
          </span>
          <div style={{ flex: 1, minWidth: 0, fontSize: 13, lineHeight: 1.4 }}>
            <span style={{ fontWeight: 800, color: '#FDE68A', marginRight: 6 }}>{caption.speaker}:</span>
            <span>{caption.text}</span>
          </div>
          <button
            type="button"
            onClick={() => stopCompanionSpeech()}
            aria-label="Stop speech"
            title="Stop speaking"
            style={{
              border: 'none',
              background: 'rgba(255, 255, 255, 0.16)',
              color: '#FFFFFF',
              borderRadius: 999,
              width: 28,
              height: 28,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <StopCircleIcon size={15} />
          </button>
        </div>
      )}

      {/* Hands-Free Voice Command Pill */}
      {voiceControlEnabled && (
        <div
          style={{
            position: 'fixed',
            right: 16,
            bottom: 'calc(var(--dock-height, 84px) + 18px)',
            zIndex: 8100,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-end',
            gap: 8,
            pointerEvents: 'none',
          }}
        >
          {(listening || lastHeard) && (
            <div
              style={{
                pointerEvents: 'auto',
                maxWidth: 270,
                padding: '8px 12px',
                borderRadius: 14,
                background: listening ? 'rgba(17, 17, 20, 0.92)' : 'rgba(255, 255, 255, 0.96)',
                color: listening ? '#FFFFFF' : '#111114',
                border: listening ? '1px solid rgba(255,255,255,0.16)' : '1px solid rgba(17,17,20,0.1)',
                boxShadow: '0 10px 26px rgba(15, 23, 42, 0.18)',
                fontSize: 11.5,
                fontWeight: 700,
                lineHeight: 1.4,
              }}
            >
              {listening
                ? `Listening... Try "Feed ${companionName}", "Take a nap", "Explore Forest", or "Read diary". Tap again to send.`
                : lastHeard}
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleToggleVoiceCommand()}
            disabled={processing}
            aria-label={listening ? 'Stop listening and run voice command' : `Voice command ${companionName}`}
            title={listening ? 'Tap to finish speaking' : `Talk hands-free to ${companionName}`}
            style={{
              pointerEvents: 'auto',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              height: 44,
              padding: listening || processing ? '0 16px' : '0 14px',
              borderRadius: 999,
              border: listening ? '1.5px solid #F43F5E' : '1px solid rgba(17, 17, 20, 0.12)',
              background: listening ? '#E11D48' : 'rgba(255, 255, 255, 0.92)',
              color: listening ? '#FFFFFF' : '#111114',
              boxShadow: listening
                ? '0 0 0 5px rgba(225, 29, 72, 0.22), 0 12px 26px rgba(15, 23, 42, 0.22)'
                : '0 10px 26px rgba(15, 23, 42, 0.16)',
              backdropFilter: 'blur(14px)',
              WebkitBackdropFilter: 'blur(14px)',
              fontSize: 12.5,
              fontWeight: 800,
              cursor: processing ? 'wait' : 'pointer',
              transition: 'transform 160ms ease, background 160ms ease, box-shadow 160ms ease',
            }}
          >
            <MicIcon size={16} />
            <span>{processing ? 'Hearing...' : listening ? 'Listening...' : 'Voice'}</span>
          </button>
        </div>
      )}
    </>
  );
};
