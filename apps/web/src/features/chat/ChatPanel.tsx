import React, { useEffect, useRef, useState } from 'react';
import {
  runBrowserSpeechRecognitionOnce,
  startMicRecorder,
  type ActiveVoiceRecorder,
} from '../../shared/lib/pet-voice.ts';

export interface ChatSemanticHit {
  memoryId: string;
  summary: string;
  category: string;
  destinationId: string | null;
  emotionalContext: string | null;
  score: number;
  source: 'pinecone' | 'local_semantic';
}

export interface ChatPanelProps {
  companionName: string;
  speciesSlug: string;
  avatarBg: string;
  messages: any[];
  chatInput: string;
  busy: boolean;
  pineconeConfigured?: boolean;
  deepgramConfigured?: boolean;
  voicePersonaName?: string;
  autoSpeak?: boolean;
  speakingKey?: string | null;
  lastSemanticHits?: ChatSemanticHit[];
  lastRecallSource?: 'pinecone' | 'local_semantic' | null;
  onToggleAutoSpeak?: () => void;
  onSpeakMessage?: (key: string, text: string) => void;
  onStopSpeaking?: () => void;
  onTranscribeAudio?: (audioBase64: string, mimeType: string) => Promise<string | null>;
  onVoiceError?: (message: string) => void;
  onChangeInput: (value: string) => void;
  onSendMessage: (message: string) => void;
  fullscreen?: boolean;
  onClose?: () => void;
}

export const ChatPanel: React.FC<ChatPanelProps> = ({
  companionName,
  speciesSlug,
  avatarBg,
  messages,
  chatInput,
  busy,
  pineconeConfigured = false,
  deepgramConfigured = false,
  voicePersonaName = 'Cute Companion Voice',
  autoSpeak = false,
  speakingKey = null,
  lastSemanticHits = [],
  lastRecallSource = null,
  onToggleAutoSpeak,
  onSpeakMessage,
  onStopSpeaking,
  onTranscribeAudio,
  onVoiceError,
  onChangeInput,
  onSendMessage,
  fullscreen = false,
  onClose,
}) => {
  const streamRef = useRef<HTMLDivElement | null>(null);
  const recorderRef = useRef<ActiveVoiceRecorder | null>(null);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const avatarSrc = `/pet-avatars/${speciesSlug || 'easter_bunny'}.png`;

  useEffect(() => {
    const el = streamRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  useEffect(() => {
    return () => {
      recorderRef.current?.cancel();
      recorderRef.current = null;
    };
  }, []);

  const lastCompanionIdx = (() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i]?.role === 'companion') return i;
    }
    return -1;
  })();

  const handleMicClick = async () => {
    if (transcribing || busy) return;

    // Stop an active Deepgram audio recording & transcribe via Nova-3
    if (recording && recorderRef.current) {
      setRecording(false);
      setTranscribing(true);
      try {
        const clip = await recorderRef.current.stop();
        recorderRef.current = null;
        if (!clip) {
          onVoiceError?.('Voice note was too short. Try speaking for a moment!');
          return;
        }
        const transcript = onTranscribeAudio
          ? await onTranscribeAudio(clip.audioBase64, clip.mimeType)
          : null;
        if (transcript && transcript.trim()) {
          onChangeInput('');
          onSendMessage(transcript.trim());
        } else {
          onVoiceError?.('Could not catch any words in that clip. Try speaking a bit closer!');
        }
      } catch (err) {
        onVoiceError?.(err instanceof Error ? err.message : 'Voice note transcription failed');
      } finally {
        setTranscribing(false);
      }
      return;
    }

    // Start recording: use real MediaRecorder -> Deepgram Nova-3 when configured, or browser SpeechRecognition fallback
    if (deepgramConfigured && onTranscribeAudio) {
      try {
        recorderRef.current = await startMicRecorder();
        setRecording(true);
      } catch (err) {
        onVoiceError?.(err instanceof Error ? err.message : 'Microphone permission denied');
      }
      return;
    }

    // Graceful browser SpeechRecognition fallback when SPRITES_DEEPGRAM_CONNECTION_ID is not yet set
    setRecording(true);
    try {
      const transcript = await runBrowserSpeechRecognitionOnce();
      if (transcript.trim()) {
        onChangeInput('');
        onSendMessage(transcript.trim());
      }
    } catch (err) {
      onVoiceError?.(err instanceof Error ? err.message : 'Voice recognition unavailable');
    } finally {
      setRecording(false);
    }
  };

  return (
    <div
      className={fullscreen ? 'pet-chat-fullscreen-card' : 'clean-card'}
      style={
        fullscreen
          ? {
              width: '100%',
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              background: '#fbfbfb',
              padding: 'max(14px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) max(14px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left))',
              boxSizing: 'border-box',
              overflow: 'hidden',
            }
          : undefined
      }
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingBottom: 12,
          borderBottom: '1px solid var(--line)',
          marginBottom: 12,
          gap: 10,
          flexWrap: 'wrap',
          flexShrink: 0,
          maxWidth: fullscreen ? 860 : undefined,
          width: '100%',
          marginInline: fullscreen ? 'auto' : undefined,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {fullscreen && onClose && (
            <button
              type="button"
              className="icon-circle"
              onClick={onClose}
              aria-label={`Back to ${companionName}`}
              title={`Back to ${companionName}`}
            >
              ←
            </button>
          )}
          <div className="chat-avatar header" style={{ background: avatarBg }}>
            <img src={avatarSrc} alt={companionName} />
          </div>
          <div>
            <div className="section-kicker">
              {pineconeConfigured ? 'Pinecone Memory' : 'Semantic Memory'} · {voicePersonaName}
            </div>
            <h2 className="section-heading">Chat with {companionName}</h2>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {onToggleAutoSpeak && (
            <button
              type="button"
              onClick={onToggleAutoSpeak}
              style={{
                border: '1px solid var(--line)',
                background: autoSpeak ? '#F4ECFF' : '#fff',
                color: autoSpeak ? '#6B2DC4' : 'var(--muted)',
                borderRadius: 99,
                padding: '4px 10px',
                fontSize: 11,
                fontWeight: 800,
                cursor: 'pointer',
              }}
              title="Automatically speak companion replies in their cute modeled voice"
            >
              {autoSpeak ? '🔊 Auto-Voice On' : '🔈 Voice'}
            </button>
          )}
          <span style={{ fontSize: 11.5, fontWeight: 800, color: '#1A9859', flexShrink: 0 }}>● Awake</span>
          {fullscreen && onClose && (
            <button
              type="button"
              className="icon-circle"
              onClick={onClose}
              aria-label="Close pet chat"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      <div
        className="chat-stream"
        ref={streamRef}
        style={
          fullscreen
            ? {
                flex: 1,
                minHeight: 0,
                maxHeight: 'none',
                maxWidth: 860,
                width: '100%',
                marginInline: 'auto',
                paddingRight: 4,
              }
            : undefined
        }
      >
        {messages.length === 0 && (
          <div className="chat-row companion">
            <div className="chat-avatar" style={{ background: avatarBg }}>
              <img src={avatarSrc} alt={companionName} />
            </div>
            <div className="chat-bubble companion">
              Hi!! Type or tap the mic to talk to me, or ask what I remember from my adventures!
            </div>
          </div>
        )}
        {messages.map((m, idx) => {
          const isCompanion = m.role === 'companion';
          const showHits = isCompanion && idx === lastCompanionIdx && lastSemanticHits.length > 0;
          const msgVoiceKey = `chat_${m.id}`;
          const isSpeakingThis = speakingKey === msgVoiceKey;
          return (
            <div key={m.id} className={`chat-row ${isCompanion ? 'companion' : 'player'}`}>
              {isCompanion && (
                <div className="chat-avatar" style={{ background: avatarBg }}>
                  <img src={avatarSrc} alt={companionName} />
                </div>
              )}
              <div className={`chat-bubble ${isCompanion ? 'companion' : 'player'}`}>
                <div>{m.content}</div>
                {isCompanion && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      marginTop: 5,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ fontSize: 10.5, opacity: 0.65, fontWeight: 700 }}>
                      {m.connector_used ? 'Fly.io OpenRouter Connector' : 'Local voice'}
                      {Array.isArray(m.referenced_memory_ids) && m.referenced_memory_ids.length > 0
                        ? ` · ${m.referenced_memory_ids.length} memories recalled`
                        : ''}
                    </div>
                    {onSpeakMessage && (
                      <button
                        type="button"
                        onClick={() =>
                          isSpeakingThis ? onStopSpeaking?.() : onSpeakMessage(msgVoiceKey, String(m.content || ''))
                        }
                        style={{
                          border: 'none',
                          background: isSpeakingThis ? '#6B2DC4' : 'rgba(107, 45, 196, 0.10)',
                          color: isSpeakingThis ? '#fff' : '#5E24B3',
                          borderRadius: 99,
                          padding: '3px 9px',
                          fontSize: 10.5,
                          fontWeight: 800,
                          cursor: 'pointer',
                        }}
                      >
                        {isSpeakingThis ? '⏹ Stop' : '🔊 Listen'}
                      </button>
                    )}
                  </div>
                )}
                {showHits && (
                  <div
                    style={{
                      marginTop: 8,
                      paddingTop: 7,
                      borderTop: '1px dashed rgba(30, 50, 40, 0.14)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 5,
                    }}
                  >
                    <div
                      style={{
                        fontSize: 10,
                        fontWeight: 800,
                        letterSpacing: '0.04em',
                        textTransform: 'uppercase',
                        color: '#1F6D48',
                      }}
                    >
                      {lastRecallSource === 'pinecone'
                        ? 'Recalled via Pinecone Vector Memory'
                        : 'Recalled via Semantic Memory Brain'}
                    </div>
                    {lastSemanticHits.slice(0, 3).map((hit) => (
                      <div
                        key={hit.memoryId}
                        style={{
                          fontSize: 11,
                          lineHeight: 1.35,
                          background: 'rgba(26, 152, 89, 0.08)',
                          borderRadius: 10,
                          padding: '5px 8px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: 8,
                        }}
                      >
                        <span style={{ color: '#24342B' }}>{hit.summary}</span>
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 800,
                            color: '#157347',
                            background: 'rgba(255,255,255,0.85)',
                            padding: '2px 6px',
                            borderRadius: 99,
                            flexShrink: 0,
                          }}
                        >
                          {Math.round(hit.score * 100)}%
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <form
        className="chat-composer"
        style={
          fullscreen
            ? {
                maxWidth: 860,
                width: '100%',
                marginInline: 'auto',
                marginTop: 10,
                flexShrink: 0,
              }
            : undefined
        }
        onSubmit={(e) => {
          e.preventDefault();
          const msg = chatInput.trim();
          if (!msg) return;
          onChangeInput('');
          onSendMessage(msg);
        }}
      >
        <button
          type="button"
          onClick={() => void handleMicClick()}
          disabled={busy || transcribing}
          aria-label={recording ? 'Stop recording voice note' : 'Record voice note'}
          title={
            recording
              ? 'Tap to finish & send voice note'
              : deepgramConfigured
                ? 'Speak a voice note (Deepgram Nova-3)'
                : 'Speak a voice note'
          }
          style={{
            width: 38,
            height: 38,
            borderRadius: '50%',
            border: recording ? '2px solid #D92D20' : '1px solid var(--line)',
            background: recording ? '#FEE4E2' : '#F6F7F5',
            color: recording ? '#B42318' : '#1E2420',
            fontSize: 15,
            cursor: 'pointer',
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
          }}
        >
          {transcribing ? '…' : recording ? '⏹' : '🎙️'}
        </button>
        <input
          placeholder={
            recording
              ? 'Listening... tap ⏹ to send'
              : transcribing
                ? 'Transcribing with Deepgram Nova-3...'
                : `Message ${companionName}...`
          }
          value={chatInput}
          onChange={(e) => onChangeInput(e.target.value)}
        />
        <button className="chat-send-btn" disabled={busy || recording || transcribing} type="submit" aria-label="Send">
          ↑
        </button>
      </form>
    </div>
  );
};
