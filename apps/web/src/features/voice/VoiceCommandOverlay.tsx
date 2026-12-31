import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  playModeledCompanionSpeech,
  runBrowserSpeechRecognitionOnce,
  startMicRecorder,
  stopCompanionSpeech,
  subscribeVoiceCaptions,
  type ActiveVoiceRecorder,
  type SpeakResponsePayload,
  type VoiceCaptionState,
} from '../../shared/lib/pet-voice.ts';
import { CaptionsIcon, MicIcon, StopCircleIcon } from '../../shared/components/UiIcons.tsx';
import { getModalPortalRoot } from '../../shared/lib/portal-root.ts';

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
  inFullscreen?: boolean;
  isExploring?: boolean;
  apiFetch: <T = any>(path: string, options?: { method?: string; body?: unknown }) => Promise<T>;
  onExecuteAction: (action: VoiceCommandAction, transcript: string) => Promise<void> | void;
  onStatusToast?: (msg: string) => void;
}

export const VoiceCommandOverlay: React.FC<VoiceCommandOverlayProps> = ({
  companionName,
  captionsEnabled,
  voiceControlEnabled,
  voiceLanguage,
  inFullscreen = false,
  isExploring = false,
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
        onStatusToast?.(
          'Did not hear clear speech in that clip. Tap Voice, speak clearly ("Go back home", "Feed", "Explore Forest"), then tap Listening to send.',
        );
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

  const overlayContent = (
    <>
      {/* Accessible Live Closed Captions Bar */}
      {captionsEnabled && caption && caption.active && (
        <div
          className={`voice-captions-floating ${inFullscreen ? 'in-fullscreen' : ''}`}
          role="status"
          aria-live="polite"
          style={{
            position: inFullscreen ? 'absolute' : 'fixed',
            left: '50%',
            bottom: inFullscreen ? 54 : 'calc(var(--dock-height, 84px) + 18px)',
            transform: 'translateX(-50%)',
            zIndex: inFullscreen ? 180 : 8200,
            maxWidth: inFullscreen ? 'min(440px, calc(100% - 28px))' : 'min(520px, calc(100vw - 28px))',
            background: 'rgba(17, 17, 20, 0.92)',
            color: '#FFFFFF',
            borderRadius: 14,
            padding: '7px 12px',
            boxShadow: '0 10px 26px rgba(15, 23, 42, 0.28)',
            border: '1px solid rgba(255, 255, 255, 0.16)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 24,
              height: 24,
              borderRadius: 8,
              background: 'rgba(255, 255, 255, 0.14)',
              flexShrink: 0,
            }}
            aria-hidden="true"
          >
            <CaptionsIcon size={14} />
          </span>
          <div className="voice-caption-text" style={{ flex: 1, minWidth: 0, fontSize: 12, lineHeight: 1.32 }}>
            <span style={{ fontWeight: 800, color: '#FDE68A', marginRight: 6 }}>{caption.speaker}</span>
            {caption.emotionLabel && (
              <span
                style={{
                  display: 'inline-block',
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: '0.02em',
                  padding: '1px 6px',
                  marginRight: 6,
                  borderRadius: 999,
                  background: 'rgba(255, 255, 255, 0.14)',
                  color: '#E0E7FF',
                  verticalAlign: 'middle',
                }}
              >
                {caption.emotionLabel}
              </span>
            )}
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
              width: 24,
              height: 24,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <StopCircleIcon size={14} />
          </button>
        </div>
      )}

      {/* Hands-Free Voice Command Pill */}
      {voiceControlEnabled && (
        <div
          className={`voice-cmd-floating ${inFullscreen ? 'in-fullscreen' : ''} ${isExploring ? 'in-explore' : ''}`}
          style={{
            position: inFullscreen ? 'absolute' : 'fixed',
            right: inFullscreen ? (isExploring ? undefined : 14) : 16,
            left: inFullscreen && isExploring ? 124 : undefined,
            bottom: inFullscreen ? 12 : 'calc(var(--dock-height, 84px) + 18px)',
            zIndex: inFullscreen ? 175 : 8100,
            display: 'flex',
            flexDirection: 'column',
            alignItems: inFullscreen && isExploring ? 'flex-start' : 'flex-end',
            gap: 6,
            pointerEvents: 'none',
          }}
        >
          {(listening || lastHeard) && (
            <div
              className="voice-cmd-heard"
              style={{
                pointerEvents: 'auto',
                maxWidth: 250,
                padding: '7px 11px',
                borderRadius: 12,
                background: listening ? 'rgba(17, 17, 20, 0.92)' : 'rgba(255, 255, 255, 0.96)',
                color: listening ? '#FFFFFF' : '#111114',
                border: listening ? '1px solid rgba(255,255,255,0.16)' : '1px solid rgba(17,17,20,0.1)',
                boxShadow: '0 8px 22px rgba(15, 23, 42, 0.18)',
                fontSize: 11,
                fontWeight: 700,
                lineHeight: 1.35,
              }}
            >
              {listening
                ? `Listening... Try "Feed ${companionName}", "Take a nap", "Explore Forest", or "Read diary".`
                : lastHeard}
            </div>
          )}

          <button
            type="button"
            className="voice-cmd-btn"
            onClick={() => void handleToggleVoiceCommand()}
            disabled={processing}
            aria-label={listening ? 'Stop listening and run voice command' : `Voice command ${companionName}`}
            title={listening ? 'Tap to finish speaking' : `Talk hands-free to ${companionName}`}
            style={{
              pointerEvents: 'auto',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              height: inFullscreen ? 34 : 42,
              padding: inFullscreen ? '0 11px' : listening || processing ? '0 15px' : '0 13px',
              borderRadius: 999,
              border: listening ? '1.5px solid #F43F5E' : '1px solid rgba(17, 17, 20, 0.12)',
              background: listening ? '#E11D48' : 'rgba(255, 255, 255, 0.9)',
              color: listening ? '#FFFFFF' : '#111114',
              boxShadow: listening
                ? '0 0 0 4px rgba(225, 29, 72, 0.22), 0 8px 20px rgba(15, 23, 42, 0.22)'
                : '0 8px 20px rgba(15, 23, 42, 0.16)',
              backdropFilter: 'blur(14px)',
              WebkitBackdropFilter: 'blur(14px)',
              fontSize: inFullscreen ? 11 : 12.5,
              fontWeight: 800,
              cursor: processing ? 'wait' : 'pointer',
              transition: 'transform 160ms ease, background 160ms ease, box-shadow 160ms ease',
            }}
          >
            <MicIcon size={inFullscreen ? 14 : 16} />
            <span>{processing ? 'Hearing...' : listening ? 'Listening...' : 'Voice'}</span>
          </button>
        </div>
      )}
    </>
  );

  if (inFullscreen && typeof document !== 'undefined') {
    return createPortal(overlayContent, getModalPortalRoot());
  }
  return overlayContent;
};
